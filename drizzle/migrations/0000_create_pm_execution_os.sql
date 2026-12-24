CREATE TABLE public.tasks (
  id text PRIMARY KEY,
  phase smallint NOT NULL CHECK (phase BETWEEN 1 AND 4),
  lane text NOT NULL CHECK (lane IN ('build', 'tech_data', 'brand_outreach')),
  kind text NOT NULL DEFAULT 'manual' CHECK (kind IN ('manual', 'automated')),
  title text NOT NULL,
  summary text NOT NULL,
  steps text[] NOT NULL DEFAULT '{}',
  acceptance_criteria text[] NOT NULL DEFAULT '{}',
  deliverable text,
  sync_source text CHECK (sync_source IN ('github', 'hackerrank')),
  sync_target integer,
  is_portfolio_artifact boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.tasks TO authenticated;
GRANT ALL ON public.tasks TO service_role;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read tasks" ON public.tasks FOR SELECT TO authenticated USING (true);

CREATE TABLE public.glossary_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  term text NOT NULL,
  category text NOT NULL DEFAULT 'Strategy',
  definition text NOT NULL,
  interview_example text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX glossary_terms_user_id_idx ON public.glossary_terms (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.glossary_terms TO authenticated;
GRANT ALL ON public.glossary_terms TO service_role;
ALTER TABLE public.glossary_terms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read built-in and own terms" ON public.glossary_terms FOR SELECT TO authenticated USING (user_id IS NULL OR user_id = (select auth.uid()));
CREATE POLICY "Add own terms" ON public.glossary_terms FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Edit own terms" ON public.glossary_terms FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Delete own terms" ON public.glossary_terms FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  task_id text REFERENCES public.tasks(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('proof', 'sync', 'reopen')),
  source text,
  value integer,
  ok boolean NOT NULL DEFAULT true,
  message text NOT NULL,
  proof_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_user_created_idx ON public.activity_logs (user_id, created_at DESC);
CREATE INDEX activity_logs_task_id_idx ON public.activity_logs (task_id);
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own logs" ON public.activity_logs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Add own logs" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.task_progress (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  task_id text NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'complete')),
  proof_url text,
  takeaway text,
  verified_via text CHECK (verified_via IN ('proof', 'sync', 'fallback')),
  checked_steps integer[] NOT NULL DEFAULT '{}',
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, task_id)
);
CREATE INDEX task_progress_task_id_idx ON public.task_progress (task_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_progress TO authenticated;
GRANT ALL ON public.task_progress TO service_role;
ALTER TABLE public.task_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own progress" ON public.task_progress FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Add own progress" ON public.task_progress FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Edit own progress" ON public.task_progress FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Delete own progress" ON public.task_progress FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  github_username text,
  hackerrank_username text,
  sql_solved integer NOT NULL DEFAULT 0,
  commits_this_week integer NOT NULL DEFAULT 0,
  last_synced_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own settings" ON public.user_settings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Add own settings" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Edit own settings" ON public.user_settings FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE FUNCTION public.validate_task_progress() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $fn$
DECLARE
  t_kind text;
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'complete' THEN
    SELECT kind INTO t_kind FROM public.tasks WHERE id = NEW.task_id;
    IF t_kind = 'automated' AND NEW.verified_via = 'sync' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.activity_logs l
        WHERE l.user_id = NEW.user_id AND l.task_id = NEW.task_id AND l.kind = 'sync' AND l.ok
      ) THEN
        RAISE EXCEPTION 'A verified sync log is required to complete this task';
      END IF;
    ELSE
      IF NEW.proof_url IS NULL OR NEW.proof_url !~* '^https://([a-z0-9-]+\.)*(github\.com|figma\.com|notion\.so|notion\.site|loom\.com)/.+' THEN
        RAISE EXCEPTION 'A valid proof URL (GitHub, Figma, Notion or Loom) is required';
      END IF;
      IF t_kind = 'manual' AND length(btrim(coalesce(NEW.takeaway, ''))) < 15 THEN
        RAISE EXCEPTION 'A short takeaway note is required';
      END IF;
    END IF;
    IF NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    END IF;
  ELSE
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER task_progress_validate BEFORE INSERT OR UPDATE ON public.task_progress
FOR EACH ROW EXECUTE FUNCTION public.validate_task_progress();

INSERT INTO public.tasks (id, phase, lane, kind, title, summary, steps, acceptance_criteria, deliverable, sync_source, sync_target, is_portfolio_artifact, sort_order) VALUES
('p1-prd-app1', 1, 'build', 'manual', 'Write the PRD for App #1',
 'A one-page-first PRD that proves you can scope a real product from a user problem down to testable requirements.',
 ARRAY['Pick one painful, specific user problem and state it as a [[JTBD]] statement.','Interview or survey 5 target users and capture verbatim quotes.','Define the [[North Star Metric]] and two [[Guardrail Metrics]].','Prioritise candidate features with [[RICE]], then cut scope with [[MoSCoW]].','Write [[PRD Acceptance Criteria]] for every Must-have in Given/When/Then form.','Publish the PRD in Notion or a GitHub repo and link it here.'],
 ARRAY['Problem, user and success metric are understandable in the first 30 seconds of reading.','Every requirement is testable and traces back to a user quote or data point.','Non-goals and open risks are explicit, the way Google and Microsoft PRDs show them.'],
 'PRD (Notion or GitHub)', NULL, NULL, true, 10),
('p1-ship-app1', 1, 'build', 'manual', 'Ship App #1 MVP to a public URL',
 'A working, publicly reachable product that a recruiter can click through in under two minutes.',
 ARRAY['Decide which decisions are [[One-Way vs. Two-Way Doors]] and move fast on the reversible ones.','Fake the hardest backend piece with a [[Wizard of Oz MVP]] if it blocks launch.','Build only the Must-haves from the PRD and deploy to a public URL.','Write a README with the problem, a demo GIF, architecture sketch and what you would build next.','Record a 2-minute Loom walkthrough narrating the trade-offs you made.'],
 ARRAY['Live URL works on first click without sign-up friction.','README explains why, not just what, with at least one explicit trade-off.','At least 3 real people have used it and their feedback is logged in the repo.'],
 'GitHub repo + Loom walkthrough', NULL, NULL, true, 20),
('p1-github-cadence', 1, 'tech_data', 'automated', 'Establish a weekly commit cadence',
 'Recruiters for technical PM roles check your GitHub graph. Prove you ship small and often.',
 ARRAY['Set up the App #1 repository with a clear folder structure and README.','Commit in small, descriptive increments rather than one large dump.','Reach 5 or more public commits in a single week.','Open the sync panel and confirm the count matches your GitHub profile.'],
 ARRAY['5+ public commits land in one calendar week.','Commit messages describe intent, for example: add onboarding empty state.','Activity is spread across at least 3 different days.'],
 'GitHub commit activity', 'github', 5, false, 30),
('p1-sql-basics', 1, 'tech_data', 'automated', 'Solve 15 SQL problems: Select and Joins',
 'Build the SQL muscle that every Google and Microsoft PM analytics round assumes you already have.',
 ARRAY['Work through the HackerRank SQL track: Basic Select, then Basic Join.','For each problem, say out loud which product question the query could answer.','Keep a short notes file of patterns: filtering, grouping, join types.','Reach 15 solved SQL problems on your HackerRank profile.'],
 ARRAY['15+ SQL problems verified on HackerRank.','You can explain INNER vs LEFT JOIN using a product example without notes.','Queries are readable: aliases, consistent casing, no SELECT star.'],
 'HackerRank SQL progress', 'hackerrank', 15, false, 40),
('p1-positioning', 1, 'brand_outreach', 'manual', 'Rewrite your PM positioning statement',
 'One sharp sentence about who you are as a PM, reflected consistently on LinkedIn and your resume.',
 ARRAY['List your 3 strongest proof points with numbers.','Draft a positioning line: I build X for Y, proven by Z.','Rewrite your LinkedIn headline and About section around it.','Ask two PMs for blunt feedback and iterate once.','Save the final version in Notion and link it here.'],
 ARRAY['A stranger can repeat what you do after reading the headline once.','Every claim is backed by a metric or a shipped artifact.','No buzzword lists: outcomes over responsibilities.'],
 'Notion doc', NULL, NULL, false, 50),
('p1-outreach-list', 1, 'brand_outreach', 'manual', 'Build a 30-person PM outreach list',
 'A targeted list of Google and Microsoft PMs and alumni you will warm up over the next three phases.',
 ARRAY['Identify 30 PMs across Google and Microsoft product areas you care about.','Note one specific, genuine hook for each person: a talk, a launch or a shared background.','Draft a 4-sentence outreach template with a clear, small ask.','Track status per person in a Notion table and link it here.'],
 ARRAY['30 named people with a personalised hook each.','Message is under 90 words and asks for 15 minutes, not a referral.','List covers at least 4 different product areas.'],
 'Notion tracker', NULL, NULL, false, 60),

('p2-ai-eval', 2, 'build', 'manual', 'Build an AI eval harness with a golden dataset',
 'Show you can measure AI quality, not just demo it. This is the artifact AI PM interviewers ask about most.',
 ARRAY['Choose one AI feature and define what a good answer means in plain language.','Assemble a [[Golden Dataset]] of 30 or more inputs with expected outputs, including edge cases.','Write a rubric and run an [[LLM-as-a-Judge]] pass alongside your own manual grades.','Report [[Hallucination Rate]] and agreement between the judge and you.','Compare two prompt or model variants and record the [[Latency vs. Accuracy Trade-off]].','Publish the harness and a results write-up on GitHub.'],
 ARRAY['Dataset, rubric and results are reproducible from the README.','Write-up states a ship or no-ship decision with a numeric threshold.','Failure cases are categorised, not just counted.'],
 'GitHub repo + results write-up', NULL, NULL, true, 110),
('p2-rag-feature', 2, 'build', 'manual', 'Add a RAG feature to App #1',
 'Extend App #1 with retrieval so you can speak concretely about how grounded AI features work.',
 ARRAY['Pick a user question that needs your own data to answer and sketch the [[RAG]] flow.','Chunk and index a small document set; note how chunk size interacts with the [[Context Window]].','Ship the feature behind a flag and test it with 5 users.','Measure answer quality with your eval harness before and after.','Write a short decision log and link the pull request here.'],
 ARRAY['Feature cites its sources in the UI.','Before and after eval numbers are reported honestly, including regressions.','You can whiteboard the retrieval flow in under 3 minutes.'],
 'GitHub pull request', NULL, NULL, false, 120),
('p2-sql-intermediate', 2, 'tech_data', 'automated', 'Reach 35 SQL problems: Aggregation and Advanced Joins',
 'Move from syntax to analysis: grouping, HAVING, subqueries and multi-table joins.',
 ARRAY['Complete the Aggregation and Advanced Join sections on HackerRank.','Rewrite 5 solutions using CTEs for readability.','Time yourself: aim for under 12 minutes on medium problems.','Reach 35 solved SQL problems on your profile.'],
 ARRAY['35+ SQL problems verified on HackerRank.','You default to CTEs over nested subqueries.','You can state the grain of every result set you produce.'],
 'HackerRank SQL progress', 'hackerrank', 35, false, 130),
('p2-github-evals', 2, 'tech_data', 'automated', 'Sustain 8+ commits a week while building evals',
 'Keep shipping visibly while the work gets harder. Consistency is the signal.',
 ARRAY['Commit eval datasets, prompts and results as separate, reviewable changes.','Tag a release when the harness first runs end to end.','Reach 8 or more public commits in a single week.'],
 ARRAY['8+ public commits land in one calendar week.','Eval results are versioned so progress over time is visible.','No secrets or API keys in the history.'],
 'GitHub commit activity', 'github', 8, false, 140),
('p2-figma-teardown', 2, 'brand_outreach', 'manual', 'Figma teardown of a Google or Microsoft product',
 'A visual product critique that demonstrates product sense on the exact products your interviewers build.',
 ARRAY['Pick one flow, for example Google Maps saved places or Microsoft Teams meeting join.','Structure the critique with [[CIRCLES]]: users, needs, prioritised solutions, trade-offs.','Annotate screenshots in Figma with what works, what hurts and why.','Propose one redesign and how you would validate it with a [[Painted Door Test]].','Name the metric you expect to move and the [[Guardrail Metrics]] you would watch.'],
 ARRAY['Critique starts from user goals, not from personal taste.','Proposed change has a hypothesis, a metric and a cheap validation plan.','Figma file is clean enough to present on a shared screen.'],
 'Figma file', NULL, NULL, true, 150),
('p2-teardown-post', 2, 'brand_outreach', 'manual', 'Publish the teardown and start 10 conversations',
 'Turn the teardown into reach: a public post and direct messages to PMs on the product.',
 ARRAY['Condense the teardown into a 6-slide carousel or a 300-word post.','Record a 3-minute Loom walking through the redesign.','Send it to 10 people from your outreach list with one specific question.','Log replies and learnings in your tracker.'],
 ARRAY['Post leads with the insight, not with the framework.','At least 10 personalised messages sent, replies logged.','One piece of feedback is incorporated back into the Figma file.'],
 'Loom or Notion write-up', NULL, NULL, false, 160),

('p3-telemetry', 3, 'build', 'manual', 'Instrument App #1 with event telemetry',
 'Add real usage tracking so every later claim about your product is backed by data.',
 ARRAY['Write a tracking plan: events, properties and the question each one answers.','Confirm the [[North Star Metric]] can be computed from those events.','Implement the events and verify them with a test session.','Build one simple dashboard: activation, weekly actives and North Star.','Link the tracking plan and dashboard screenshot here.'],
 ARRAY['Every event maps to a decision you might make.','Naming is consistent: object_action, in past tense.','Dashboard answers: is the product getting better week over week?'],
 'Notion tracking plan or GitHub pull request', NULL, NULL, false, 210),
('p3-experiment', 3, 'build', 'manual', 'Write an A/B experiment design doc',
 'A rigorous experiment plan shows you can make decisions under uncertainty, the core of execution interviews.',
 ARRAY['State the hypothesis, primary metric and minimum detectable effect.','Choose [[Guardrail Metrics]] that would stop the launch.','Plan for the [[Novelty Effect]]: how long you run and what you compare.','Decide the launch rule in advance, including what you do with a flat result.','Publish the doc and link it here.'],
 ARRAY['Decision rule is written before any data exists.','Sample size and duration are justified, not guessed.','Doc names one way the result could mislead you.'],
 'Notion doc', NULL, NULL, false, 220),
('p3-sql-advanced', 3, 'tech_data', 'automated', 'Reach 60 SQL problems: Window Functions',
 'Window functions are the difference between passing and acing the analytics round.',
 ARRAY['Practise ROW_NUMBER, RANK, LAG and running totals.','Solve at least 10 problems phrased as product questions: retention, funnels, top N per group.','Reach 60 solved SQL problems on your profile.'],
 ARRAY['60+ SQL problems verified on HackerRank.','You can write a 7-day retention query from memory.','You narrate your approach before typing, as you would in an interview.'],
 'HackerRank SQL progress', 'hackerrank', 60, false, 230),
('p3-cohort-analysis', 3, 'tech_data', 'manual', 'Publish a retention cohort analysis case study',
 'A SQL-backed analysis of real or public data that ends in a product recommendation.',
 ARRAY['Pull App #1 telemetry or a public dataset into a SQL database.','Run a [[Cohort Analysis]] of weekly retention by signup week.','Look for a [[Flattening Retention Curve]] and explain what it means for product-market fit.','Segment by one behaviour to find what retained users do differently.','Write up the queries, charts and a recommendation on GitHub.'],
 ARRAY['Queries are in the repo and runnable.','Charts are labelled so a non-analyst can read them.','Ends with one clear recommendation and its expected impact.'],
 'GitHub repo with SQL + write-up', NULL, NULL, true, 240),
('p3-coffee-chats', 3, 'brand_outreach', 'manual', 'Complete 5 coffee chats with Google or Microsoft PMs',
 'Real conversations that sharpen your stories and surface how each team actually works.',
 ARRAY['Book 5 chats from your outreach list.','Prepare 3 questions each about how the team measures success.','Capture new jargon in the glossary straight after every call.','Send a thank-you note with one thing you acted on.','Log notes per chat in Notion and link the page here.'],
 ARRAY['5 completed chats with notes.','At least 3 new terms or frameworks added to the glossary.','One chat leads to an introduction or a follow-up.'],
 'Notion notes', NULL, NULL, false, 250),
('p3-metrics-post', 3, 'brand_outreach', 'manual', 'Share your metrics story publicly',
 'Publish what the data taught you about App #1. Specific numbers build credibility fast.',
 ARRAY['Pick the single most surprising finding from your cohort analysis.','Write it as: what I expected, what the data showed, what I changed.','Record a short Loom or publish a Notion page.','Share it with the PMs you spoke to.'],
 ARRAY['Contains at least one real chart and one real number.','Admits what did not work.','Readable in under 2 minutes.'],
 'Loom or Notion page', NULL, NULL, false, 260),

('p4-portfolio', 4, 'build', 'manual', 'Publish your portfolio with 3 case studies',
 'One link that carries your whole story: the artifact every recruiter screen starts from.',
 ARRAY['Write 3 case studies: App #1, the AI eval work and the cohort analysis.','Use the same spine for each: problem, decision, trade-off, result, what you would do next.','Lead every case study with the outcome metric.','Put the portfolio source on GitHub and link it here.','Ask 2 PMs to review it cold and fix what confused them.'],
 ARRAY['A recruiter understands your strongest result within 20 seconds.','Each case study shows a decision you made, not just a task you did.','All links work and every artifact is public.'],
 'GitHub repo for portfolio site', NULL, NULL, true, 310),
('p4-premortem', 4, 'build', 'manual', 'Run a pre-mortem and write the v2 roadmap',
 'Show senior-level judgment: anticipate failure and prioritise what comes next.',
 ARRAY['Run a [[Pre-Mortem]]: imagine App #1 failed in 6 months and list why.','Turn the top 3 risks into mitigations or experiments.','Prioritise v2 candidates with [[RICE]] and present a now, next, later view.','Publish the doc and link it here.'],
 ARRAY['Risks are specific and ranked by likelihood and impact.','Roadmap explains what you are not doing and why.','Fits on one page.'],
 'Notion doc', NULL, NULL, false, 320),
('p4-sql-interview-ready', 4, 'tech_data', 'automated', 'Reach 80 SQL problems: interview speed',
 'Final sharpening so SQL is never the reason you lose a loop.',
 ARRAY['Redo your 10 slowest problems against a timer.','Mix in hard problems that combine joins, windows and aggregation.','Reach 80 solved SQL problems on your profile.'],
 ARRAY['80+ SQL problems verified on HackerRank.','Medium problems solved in under 10 minutes.','You check edge cases aloud: nulls, duplicates, ties.'],
 'HackerRank SQL progress', 'hackerrank', 80, false, 330),
('p4-analytics-mock', 4, 'tech_data', 'manual', 'Record a timed analytics mock interview',
 'A full metrics-and-SQL round on camera, so you can see exactly what an interviewer sees.',
 ARRAY['Pick a prompt such as: daily actives dropped 8 percent, investigate.','Structure the diagnosis out loud before touching data.','Write the supporting SQL live within 20 minutes.','Record on Loom, rewatch and note 3 fixes.'],
 ARRAY['Clear structure: clarify, segment, hypothesise, verify.','SQL is correct and explained as you write.','You land on a recommendation, not just a finding.'],
 'Loom recording', NULL, NULL, false, 340),
('p4-mock-loops', 4, 'brand_outreach', 'manual', 'Complete 6 mock interviews across all round types',
 'Rehearse the full loop: product sense, execution, technical and leadership.',
 ARRAY['Schedule 6 mocks: 2 product sense, 2 execution, 1 technical, 1 leadership.','Use [[CIRCLES]] for product sense and a metrics tree for execution.','Record each session and score yourself against the interviewer rubric.','Log feedback themes in Notion and link the page here.'],
 ARRAY['6 mocks done with written feedback for each.','The same feedback does not appear three times in a row.','You can answer: why Google or why Microsoft, in 60 seconds.'],
 'Notion feedback log', NULL, NULL, false, 350),
('p4-referrals', 4, 'brand_outreach', 'manual', 'Secure 3 referrals and submit applications',
 'Convert the relationships you built into referred applications for specific roles.',
 ARRAY['Shortlist 6 open roles that match your portfolio.','Ask your warmest contacts for a referral with a ready-to-forward blurb.','Tailor your resume to each role using the job description language.','Track applications and stages in Notion and link the tracker here.'],
 ARRAY['3 referred applications submitted.','Each application links to the portfolio.','Follow-ups are scheduled, not left to chance.'],
 'Notion application tracker', NULL, NULL, false, 360);

INSERT INTO public.glossary_terms (term, category, definition, interview_example) VALUES
('RICE', 'Prioritization', 'A scoring method: Reach times Impact times Confidence, divided by Effort. It forces you to compare ideas with the same yardstick instead of arguing by opinion.', 'Asked how you would prioritise three Gmail features, score each on Reach, Impact, Confidence and Effort, then explain why the highest score still might not ship first.'),
('MoSCoW', 'Prioritization', 'Sorting requirements into Must have, Should have, Could have and Will not have. It is a scope-cutting tool for a fixed deadline.', 'When the interviewer halves your timeline, say: I would re-cut scope with MoSCoW and here is what moves from Must to Should.'),
('JTBD', 'Discovery', 'Jobs To Be Done: people hire a product to make progress in a situation. You describe the job, not the persona.', 'For a food delivery prompt: When I finish work late, I want dinner sorted in two taps, so I can spend the evening with my family.'),
('CIRCLES', 'Discovery', 'A product design answer structure: Comprehend the situation, Identify the customer, Report needs, Cut through prioritisation, List solutions, Evaluate trade-offs, Summarise.', 'In a design-a-product question for Google, use it silently as your skeleton so you never skip users or trade-offs.'),
('North Star Metric', 'Metrics', 'The single metric that best captures the value customers get from the product. If it grows healthily, the business should follow.', 'For Microsoft Teams you might propose weekly meetings completed with 2 or more participants, and explain why it beats daily active users.'),
('Guardrail Metrics', 'Metrics', 'Metrics you promise not to harm while improving your target metric, such as latency, crash rate or unsubscribes.', 'Proposing more notifications to lift engagement? Name opt-out rate and uninstall rate as guardrails that would stop the launch.'),
('Novelty Effect', 'Experimentation', 'A short-lived lift caused by users reacting to something new, which fades once the change feels normal.', 'If an A/B test shows plus 6 percent in week one, say you would keep it running and compare new users against returning users before deciding.'),
('Painted Door Test', 'Experimentation', 'Showing a button or entry point for a feature that does not exist yet, to measure real interest before building it.', 'Before building offline mode, add an Enable offline button, count clicks, then show a coming soon message.'),
('Wizard of Oz MVP', 'Experimentation', 'A product that looks automated to the user but is run manually behind the scenes, so you can test demand before building the technology.', 'Launch an AI travel planner where you personally write the first 50 itineraries to learn what users actually ask for.'),
('One-Way vs. Two-Way Doors', 'Strategy', 'A decision test: two-way doors are reversible, so decide fast; one-way doors are hard to undo, so slow down and gather more evidence.', 'Changing a button label is a two-way door. Changing pricing or deleting user data is a one-way door that deserves a deeper review.'),
('Flattening Retention Curve', 'Metrics', 'When the percentage of a cohort still active stops declining and levels off. A curve that flattens above zero is a strong sign of product-market fit.', 'Asked whether a product has product-market fit, say you would plot retention by cohort and look for where, and whether, the curve flattens.'),
('Pre-Mortem', 'Strategy', 'Imagining the launch has already failed and working backwards to list the reasons, so you can fix them before they happen.', 'Before a launch-readiness question, say: let us assume this failed in six months. The three most likely causes are...'),
('Cohort Analysis', 'Metrics', 'Grouping users by a shared starting point, usually signup week, and tracking their behaviour over time so trends are not hidden by averages.', 'When daily actives are flat, split by signup cohort to see whether new users retain worse than older ones.'),
('RAG', 'AI & Evals', 'Retrieval-Augmented Generation: the system first fetches relevant documents, then gives them to the model to answer from, which keeps answers grounded and current.', 'For an internal help bot, explain that you would retrieve policy documents first so the model answers from them rather than from memory.'),
('LLM-as-a-Judge', 'AI & Evals', 'Using one language model to grade the outputs of another against a rubric, so quality can be measured at scale.', 'Describe checking the judge against 50 human-graded examples before trusting its scores.'),
('Golden Dataset', 'AI & Evals', 'A curated set of inputs with known-good answers that you rerun on every change to catch regressions.', 'Before shipping a new prompt, run it against 200 golden examples and block the release if accuracy drops.'),
('Hallucination Rate', 'AI & Evals', 'The share of model responses that contain confident but unsupported or false statements.', 'Set a launch bar such as under 2 percent hallucinations on the golden set, with stricter limits for medical or financial answers.'),
('Context Window', 'AI & Evals', 'The maximum amount of text a model can consider at once, covering both what you send and what it writes back.', 'Explain why you cannot paste a whole knowledge base into the prompt, and how chunking and retrieval solve that.'),
('Latency vs. Accuracy Trade-off', 'AI & Evals', 'Bigger models and extra steps usually answer better but slower and at higher cost. The PM decides where the product should sit.', 'For autocomplete you choose speed; for a contract review tool you accept a 10-second wait for a better answer.'),
('PRD Acceptance Criteria', 'Delivery', 'Specific, testable conditions a feature must meet to count as done, often written as Given, When, Then.', 'Given a signed-in user with an empty cart, when they open checkout, then they see an empty state with a link back to the shop.');