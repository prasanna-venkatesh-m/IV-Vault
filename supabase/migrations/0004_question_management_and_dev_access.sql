-- Interview Vault: Phase 2 & 3 Migration
-- 1. Additional index for archived/updated sorting
-- 2. PostgreSQL duplicate detection RPC (normalized exact + pg_trgm + FTS)
-- 3. Database-level combined search/filter/sort/pagination RPC
-- 4. Temporary development workspace user & RLS policies while AUTH_ENABLED = false

-- 1. Index for active/archived listing sorted by updated_at
CREATE INDEX IF NOT EXISTS questions_user_archived_updated_idx
  ON public.questions (user_id, archived_at, updated_at DESC);

-- 2. Duplicate detection RPC
CREATE OR REPLACE FUNCTION public.detect_question_duplicates(
  p_user_id uuid,
  p_title text,
  p_exclude_question_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  title text,
  short_answer text,
  category_id uuid,
  priority public.question_priority,
  difficulty public.question_difficulty,
  learning_status public.learning_status,
  archived_at timestamptz,
  is_exact boolean,
  trgm_similarity real,
  fts_rank real
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_normalized text := public.normalize_question_text(coalesce(p_title, ''));
  v_tsquery tsquery;
BEGIN
  IF char_length(v_normalized) = 0 THEN
    RETURN;
  END IF;

  BEGIN
    v_tsquery := websearch_to_tsquery('english', p_title);
  EXCEPTION WHEN OTHERS THEN
    v_tsquery := plainto_tsquery('english', p_title);
  END;

  RETURN QUERY
  SELECT
    q.id,
    q.title,
    q.short_answer,
    q.category_id,
    q.priority,
    q.difficulty,
    q.learning_status,
    q.archived_at,
    (q.normalized_title = v_normalized) AS is_exact,
    similarity(q.normalized_title, v_normalized)::real AS trgm_similarity,
    CASE
      WHEN v_tsquery IS NOT NULL AND v_tsquery::text <> ''
        THEN ts_rank_cd(q.search_vector, v_tsquery)::real
      ELSE 0::real
    END AS fts_rank
  FROM public.questions q
  WHERE q.user_id = p_user_id
    AND q.archived_at IS NULL
    AND (p_exclude_question_id IS NULL OR q.id <> p_exclude_question_id)
    AND (
      q.normalized_title = v_normalized
      OR similarity(q.normalized_title, v_normalized) >= 0.25
      OR (v_tsquery IS NOT NULL AND v_tsquery::text <> '' AND q.search_vector @@ v_tsquery)
    )
  ORDER BY
    (q.normalized_title = v_normalized) DESC,
    similarity(q.normalized_title, v_normalized) DESC,
    fts_rank DESC,
    q.updated_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 8), 25));
END;
$$;

-- 3. Combined database-level search, filtering, sorting, and pagination RPC
CREATE OR REPLACE FUNCTION public.search_questions(
  p_user_id uuid,
  p_search text DEFAULT NULL,
  p_category_id uuid DEFAULT NULL,
  p_subcategory_id uuid DEFAULT NULL,
  p_role_id uuid DEFAULT NULL,
  p_priority public.question_priority DEFAULT NULL,
  p_difficulty public.question_difficulty DEFAULT NULL,
  p_learning_status public.learning_status DEFAULT NULL,
  p_bookmarked_only boolean DEFAULT false,
  p_archived_mode text DEFAULT 'active',
  p_sort_by text DEFAULT 'updated_desc',
  p_limit integer DEFAULT 12,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  title text,
  short_answer text,
  category_id uuid,
  subcategory_id uuid,
  priority public.question_priority,
  difficulty public.question_difficulty,
  learning_status public.learning_status,
  last_revised_at timestamptz,
  next_revision_at timestamptz,
  revision_count integer,
  archived_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  is_bookmarked boolean,
  search_rank real,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_search text := trim(coalesce(p_search, ''));
  v_norm_search text := public.normalize_question_text(trim(coalesce(p_search, '')));
  v_tsquery tsquery;
BEGIN
  IF char_length(v_search) > 0 THEN
    BEGIN
      v_tsquery := websearch_to_tsquery('english', v_search);
    EXCEPTION WHEN OTHERS THEN
      v_tsquery := plainto_tsquery('english', v_search);
    END;
  END IF;

  RETURN QUERY
  WITH filtered AS (
    SELECT
      q.id,
      q.title,
      q.short_answer,
      q.category_id,
      q.subcategory_id,
      q.priority,
      q.difficulty,
      q.learning_status,
      q.last_revised_at,
      q.next_revision_at,
      q.revision_count,
      q.archived_at,
      q.created_at,
      q.updated_at,
      EXISTS (
        SELECT 1 FROM public.question_bookmarks qb
        WHERE qb.question_id = q.id AND qb.user_id = p_user_id
      ) AS is_bookmarked,
      CASE
        WHEN char_length(v_search) = 0 THEN 0::real
        ELSE (
          coalesce(
            CASE WHEN v_tsquery IS NOT NULL AND v_tsquery::text <> ''
              THEN ts_rank_cd(q.search_vector, v_tsquery)
              ELSE 0
            END,
            0
          ) + coalesce(similarity(q.normalized_title, v_norm_search), 0)
        )::real
      END AS search_rank
    FROM public.questions q
    WHERE q.user_id = p_user_id
      AND (
        (p_archived_mode = 'active' AND q.archived_at IS NULL)
        OR (p_archived_mode = 'archived' AND q.archived_at IS NOT NULL)
        OR (p_archived_mode = 'all')
      )
      AND (p_category_id IS NULL OR q.category_id = p_category_id)
      AND (p_subcategory_id IS NULL OR q.subcategory_id = p_subcategory_id)
      AND (p_priority IS NULL OR q.priority = p_priority)
      AND (p_difficulty IS NULL OR q.difficulty = p_difficulty)
      AND (p_learning_status IS NULL OR q.learning_status = p_learning_status)
      AND (
        p_role_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.question_roles qr
          WHERE qr.question_id = q.id
            AND qr.user_id = p_user_id
            AND qr.role_id = p_role_id
        )
      )
      AND (
        NOT coalesce(p_bookmarked_only, false)
        OR EXISTS (
          SELECT 1 FROM public.question_bookmarks qb
          WHERE qb.question_id = q.id AND qb.user_id = p_user_id
        )
      )
      AND (
        char_length(v_search) = 0
        OR (v_tsquery IS NOT NULL AND v_tsquery::text <> '' AND q.search_vector @@ v_tsquery)
        OR (char_length(v_norm_search) > 0 AND q.normalized_title % v_norm_search)
        OR q.title ILIKE ('%' || v_search || '%')
        OR q.short_answer ILIKE ('%' || v_search || '%')
      )
  )
  SELECT
    f.*,
    count(*) OVER () AS total_count
  FROM filtered f
  ORDER BY
    CASE WHEN p_sort_by = 'relevance' AND char_length(v_search) > 0 THEN f.search_rank END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'title_asc' THEN f.title END ASC,
    CASE WHEN p_sort_by = 'title_desc' THEN f.title END DESC,
    CASE WHEN p_sort_by = 'created_desc' THEN f.created_at END DESC,
    CASE WHEN p_sort_by = 'created_asc' THEN f.created_at END ASC,
    CASE WHEN p_sort_by = 'priority_desc' THEN
      CASE f.priority
        WHEN 'critical' THEN 4
        WHEN 'high' THEN 3
        WHEN 'medium' THEN 2
        WHEN 'low' THEN 1
      END
    END DESC,
    CASE WHEN p_sort_by = 'revision_asc' THEN f.next_revision_at END ASC NULLS LAST,
    f.updated_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 12), 100))
  OFFSET greatest(0, coalesce(p_offset, 0));
END;
$$;

-- 4. Temporary dev workspace user & RLS policies while AUTH_ENABLED = false
-- Remove or disable these policies when authentication is re-enabled.
INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES (
  '00000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000000'::uuid,
  'authenticated',
  'authenticated',
  'dev@interview-vault.local',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

-- Ensure default categories/subcategories/roles exist for the dev workspace
SELECT public.seed_user_defaults('00000000-0000-0000-0000-000000000001'::uuid);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'categories',
    'subcategories',
    'roles',
    'questions',
    'tags',
    'question_roles',
    'question_tags',
    'question_images',
    'related_questions',
    'revision_history',
    'question_bookmarks',
    'user_notes',
    'practice_sessions'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "dev_no_auth_all" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "dev_no_auth_all" ON public.%I FOR ALL TO anon USING (user_id = ''00000000-0000-0000-0000-000000000001''::uuid) WITH CHECK (user_id = ''00000000-0000-0000-0000-000000000001''::uuid);',
      tbl
    );
  END LOOP;
END
$$;
