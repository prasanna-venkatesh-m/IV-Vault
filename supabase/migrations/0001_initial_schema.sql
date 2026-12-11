-- Interview Vault: Initial Normalized Schema & Row Level Security
-- Safe to run on Supabase PostgreSQL 15+

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- Optional future semantic search extension (enable in Supabase Dashboard -> Extensions when needed):
-- CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Enum Types
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'question_priority') THEN
    CREATE TYPE public.question_priority AS ENUM ('critical', 'high', 'medium', 'low');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'question_difficulty') THEN
    CREATE TYPE public.question_difficulty AS ENUM ('beginner', 'intermediate', 'advanced');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'learning_status') THEN
    CREATE TYPE public.learning_status AS ENUM ('not_started', 'learning', 'learned');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'revision_result') THEN
    CREATE TYPE public.revision_result AS ENUM ('remembered', 'partially_remembered', 'need_to_revise_again');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'question_relation_type') THEN
    CREATE TYPE public.question_relation_type AS ENUM ('related', 'prerequisite', 'follow_up', 'alternative');
  END IF;
END
$$;

-- 3. Helper Functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Normalizes question text deterministically for exact duplicate matching & trigram similarity.
-- Preserves tech symbols (#, +, .) while stripping punctuation and collapsing whitespace.
CREATE OR REPLACE FUNCTION public.normalize_question_text(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT trim(
    regexp_replace(
      regexp_replace(lower(trim(input)), '[^a-z0-9#+.\s]+', ' ', 'g'),
      '\s+',
      ' ',
      'g'
    )
  );
$$;

-- 4. Core Taxonomy Tables
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS categories_user_lower_name_uidx
  ON public.categories (user_id, lower(trim(name)));

CREATE TABLE IF NOT EXISTS public.subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_lower_name_uidx
  ON public.subcategories (category_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS subcategories_user_category_idx
  ON public.subcategories (user_id, category_id);

CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS roles_user_lower_name_uidx
  ON public.roles (user_id, lower(trim(name)));

-- 5. Questions Table
CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  subcategory_id uuid REFERENCES public.subcategories(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 500),
  normalized_title text GENERATED ALWAYS AS (public.normalize_question_text(title)) STORED,
  short_answer text NOT NULL DEFAULT '',
  definition text NOT NULL DEFAULT '',
  detailed_explanation text NOT NULL DEFAULT '',
  practical_example text NOT NULL DEFAULT '',
  code_example text,
  code_language text,
  priority public.question_priority NOT NULL DEFAULT 'medium',
  difficulty public.question_difficulty NOT NULL DEFAULT 'intermediate',
  learning_status public.learning_status NOT NULL DEFAULT 'not_started',
  last_revised_at timestamptz,
  next_revision_at timestamptz,
  revision_count integer NOT NULL DEFAULT 0 CHECK (revision_count >= 0),
  last_revision_result public.revision_result,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'mcp', 'import')),
  archived_at timestamptz,
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(short_answer, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(definition, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(detailed_explanation, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(practical_example, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(code_example, '')), 'D')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Concurrent-safe exact duplicate protection for active questions per user
CREATE UNIQUE INDEX IF NOT EXISTS questions_user_normalized_title_uidx
  ON public.questions (user_id, normalized_title)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS questions_user_created_idx
  ON public.questions (user_id, created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS questions_user_filters_idx
  ON public.questions (user_id, category_id, subcategory_id, priority, difficulty, learning_status)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS questions_user_revision_idx
  ON public.questions (user_id, next_revision_at)
  WHERE archived_at IS NULL AND next_revision_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS questions_search_vector_idx
  ON public.questions USING gin (search_vector);

CREATE INDEX IF NOT EXISTS questions_normalized_title_trgm_idx
  ON public.questions USING gin (normalized_title gin_trgm_ops);

-- 6. Tags & Junction Tables
CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  slug text NOT NULL CHECK (char_length(trim(slug)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS tags_user_lower_name_uidx
  ON public.tags (user_id, lower(trim(name)));

CREATE TABLE IF NOT EXISTS public.question_roles (
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, role_id)
);

CREATE INDEX IF NOT EXISTS question_roles_role_idx
  ON public.question_roles (user_id, role_id);

CREATE TABLE IF NOT EXISTS public.question_tags (
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (question_id, tag_id)
);

CREATE INDEX IF NOT EXISTS question_tags_tag_idx
  ON public.question_tags (user_id, tag_id);

-- 7. Question Images, Related Questions, Bookmarks, Notes, Revision & Practice
CREATE TABLE IF NOT EXISTS public.question_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  storage_path text,
  external_url text,
  caption text NOT NULL DEFAULT '',
  mime_type text,
  file_size_bytes integer CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (storage_path IS NOT NULL OR external_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS question_images_question_idx
  ON public.question_images (user_id, question_id, sort_order);

CREATE TABLE IF NOT EXISTS public.related_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  related_question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  relation_type public.question_relation_type NOT NULL DEFAULT 'related',
  similarity_score real CHECK (similarity_score IS NULL OR (similarity_score >= 0 AND similarity_score <= 1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (question_id <> related_question_id),
  UNIQUE (question_id, related_question_id)
);

CREATE INDEX IF NOT EXISTS related_questions_question_idx
  ON public.related_questions (user_id, question_id);

CREATE TABLE IF NOT EXISTS public.revision_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  result public.revision_result NOT NULL,
  revised_at timestamptz NOT NULL DEFAULT now(),
  scheduled_next_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS revision_history_question_idx
  ON public.revision_history (user_id, question_id, revised_at DESC);

CREATE TABLE IF NOT EXISTS public.question_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS question_bookmarks_user_idx
  ON public.question_bookmarks (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.practice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_questions integer NOT NULL CHECK (total_questions > 0),
  correct_count integer NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  partial_count integer NOT NULL DEFAULT 0 CHECK (partial_count >= 0),
  incorrect_count integer NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS practice_sessions_user_idx
  ON public.practice_sessions (user_id, created_at DESC);

-- 8. Updated-At Triggers
DROP TRIGGER IF EXISTS set_categories_updated_at ON public.categories;
CREATE TRIGGER set_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_subcategories_updated_at ON public.subcategories;
CREATE TRIGGER set_subcategories_updated_at
  BEFORE UPDATE ON public.subcategories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_roles_updated_at ON public.roles;
CREATE TRIGGER set_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_questions_updated_at ON public.questions;
CREATE TRIGGER set_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_question_images_updated_at ON public.question_images;
CREATE TRIGGER set_question_images_updated_at
  BEFORE UPDATE ON public.question_images
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_notes_updated_at ON public.user_notes;
CREATE TRIGGER set_user_notes_updated_at
  BEFORE UPDATE ON public.user_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Row Level Security (RLS)
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.related_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;

-- Standard owner-scoped RLS policies
CREATE POLICY "categories_owner_all" ON public.categories
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "subcategories_owner_all" ON public.subcategories
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "roles_owner_all" ON public.roles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "questions_owner_all" ON public.questions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "tags_owner_all" ON public.tags
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "question_roles_owner_all" ON public.question_roles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.roles r WHERE r.id = role_id AND r.user_id = auth.uid())
  );

CREATE POLICY "question_tags_owner_all" ON public.question_tags
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id AND t.user_id = auth.uid())
  );

CREATE POLICY "question_images_owner_all" ON public.question_images
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
  );

CREATE POLICY "related_questions_owner_all" ON public.related_questions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.questions rq WHERE rq.id = related_question_id AND rq.user_id = auth.uid())
  );

CREATE POLICY "revision_history_owner_all" ON public.revision_history
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
  );

CREATE POLICY "question_bookmarks_owner_all" ON public.question_bookmarks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
  );

CREATE POLICY "user_notes_owner_all" ON public.user_notes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id = question_id AND q.user_id = auth.uid())
  );

CREATE POLICY "practice_sessions_owner_all" ON public.practice_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
