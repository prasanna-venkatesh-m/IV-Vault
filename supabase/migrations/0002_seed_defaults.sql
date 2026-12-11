-- Interview Vault: Dynamic Default Taxonomy Seeding
-- Seeds initial categories, subcategories, and roles per user on signup (and idempotently on demand).

CREATE OR REPLACE FUNCTION public.seed_user_defaults(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_csharp_id uuid;
  v_react_id uuid;
  v_sql_id uuid;
  v_devops_id uuid;
BEGIN
  -- Initial Categories
  INSERT INTO public.categories (user_id, name, slug, sort_order)
  VALUES
    (target_user_id, 'C# / .NET', 'csharp-dotnet', 1),
    (target_user_id, 'React', 'react', 2),
    (target_user_id, 'SQL', 'sql', 3),
    (target_user_id, 'DevOps', 'devops', 4),
    (target_user_id, 'JavaScript', 'javascript', 5),
    (target_user_id, 'System Design', 'system-design', 6),
    (target_user_id, 'Azure', 'azure', 7),
    (target_user_id, 'AWS', 'aws', 8),
    (target_user_id, 'Microservices', 'microservices', 9)
  ON CONFLICT (user_id, slug) DO NOTHING;

  SELECT id INTO v_csharp_id FROM public.categories WHERE user_id = target_user_id AND slug = 'csharp-dotnet';
  SELECT id INTO v_react_id FROM public.categories WHERE user_id = target_user_id AND slug = 'react';
  SELECT id INTO v_sql_id FROM public.categories WHERE user_id = target_user_id AND slug = 'sql';
  SELECT id INTO v_devops_id FROM public.categories WHERE user_id = target_user_id AND slug = 'devops';

  -- C# / .NET Subcategories
  IF v_csharp_id IS NOT NULL THEN
    INSERT INTO public.subcategories (user_id, category_id, name, slug, sort_order)
    VALUES
      (target_user_id, v_csharp_id, 'OOP', 'oop', 1),
      (target_user_id, v_csharp_id, 'Collections', 'collections', 2),
      (target_user_id, v_csharp_id, 'LINQ', 'linq', 3),
      (target_user_id, v_csharp_id, 'Async/Await', 'async-await', 4),
      (target_user_id, v_csharp_id, 'Delegates', 'delegates', 5),
      (target_user_id, v_csharp_id, 'Dependency Injection', 'dependency-injection', 6),
      (target_user_id, v_csharp_id, 'ASP.NET Core', 'aspnet-core', 7),
      (target_user_id, v_csharp_id, 'Entity Framework', 'entity-framework', 8),
      (target_user_id, v_csharp_id, 'Exception Handling', 'exception-handling', 9),
      (target_user_id, v_csharp_id, 'Memory Management', 'memory-management', 10)
    ON CONFLICT (category_id, slug) DO NOTHING;
  END IF;

  -- React Subcategories
  IF v_react_id IS NOT NULL THEN
    INSERT INTO public.subcategories (user_id, category_id, name, slug, sort_order)
    VALUES
      (target_user_id, v_react_id, 'Components', 'components', 1),
      (target_user_id, v_react_id, 'Props and State', 'props-and-state', 2),
      (target_user_id, v_react_id, 'Hooks', 'hooks', 3),
      (target_user_id, v_react_id, 'Redux', 'redux', 4),
      (target_user_id, v_react_id, 'Context API', 'context-api', 5),
      (target_user_id, v_react_id, 'Performance', 'performance', 6),
      (target_user_id, v_react_id, 'Routing', 'routing', 7),
      (target_user_id, v_react_id, 'Lifecycle', 'lifecycle', 8)
    ON CONFLICT (category_id, slug) DO NOTHING;
  END IF;

  -- SQL Subcategories
  IF v_sql_id IS NOT NULL THEN
    INSERT INTO public.subcategories (user_id, category_id, name, slug, sort_order)
    VALUES
      (target_user_id, v_sql_id, 'Joins', 'joins', 1),
      (target_user_id, v_sql_id, 'Indexes', 'indexes', 2),
      (target_user_id, v_sql_id, 'Stored Procedures', 'stored-procedures', 3),
      (target_user_id, v_sql_id, 'Functions', 'functions', 4),
      (target_user_id, v_sql_id, 'Transactions', 'transactions', 5),
      (target_user_id, v_sql_id, 'Query Optimization', 'query-optimization', 6),
      (target_user_id, v_sql_id, 'Window Functions', 'window-functions', 7)
    ON CONFLICT (category_id, slug) DO NOTHING;
  END IF;

  -- DevOps Subcategories
  IF v_devops_id IS NOT NULL THEN
    INSERT INTO public.subcategories (user_id, category_id, name, slug, sort_order)
    VALUES
      (target_user_id, v_devops_id, 'Git', 'git', 1),
      (target_user_id, v_devops_id, 'Docker', 'docker', 2),
      (target_user_id, v_devops_id, 'Kubernetes', 'kubernetes', 3),
      (target_user_id, v_devops_id, 'CI/CD', 'ci-cd', 4),
      (target_user_id, v_devops_id, 'Azure DevOps', 'azure-devops', 5),
      (target_user_id, v_devops_id, 'AWS', 'aws', 6),
      (target_user_id, v_devops_id, 'Monitoring', 'monitoring', 7),
      (target_user_id, v_devops_id, 'Infrastructure as Code', 'infrastructure-as-code', 8)
    ON CONFLICT (category_id, slug) DO NOTHING;
  END IF;

  -- Initial Roles
  INSERT INTO public.roles (user_id, name, slug, sort_order)
  VALUES
    (target_user_id, 'Software Engineer', 'software-engineer', 1),
    (target_user_id, 'Backend Engineer', 'backend-engineer', 2),
    (target_user_id, 'Frontend Engineer', 'frontend-engineer', 3),
    (target_user_id, 'Full Stack Developer', 'full-stack-developer', 4),
    (target_user_id, '.NET Developer', 'dotnet-developer', 5),
    (target_user_id, 'React Developer', 'react-developer', 6),
    (target_user_id, 'DevOps Engineer', 'devops-engineer', 7),
    (target_user_id, 'Cloud Engineer', 'cloud-engineer', 8),
    (target_user_id, 'Database Developer', 'database-developer', 9),
    (target_user_id, 'Technical Lead', 'technical-lead', 10)
  ON CONFLICT (user_id, slug) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.seed_user_defaults(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_defaults();
