DROP MATERIALIZED VIEW IF EXISTS progress.course_statistics;

CREATE MATERIALIZED VIEW progress.course_statistics AS
SELECT
  course_id,
  COUNT(*) AS total_enrollments,
  COUNT(*) FILTER (WHERE status = 'completed') AS completed_count,
  AVG(progress_percentage) AS avg_progress,
  AVG(EXTRACT(EPOCH FROM (completed_at - enrolled_at)) / 86400)
    FILTER (WHERE completed_at IS NOT NULL) AS avg_completion_days
FROM progress.enrollments
GROUP BY course_id;

CREATE UNIQUE INDEX idx_course_stats
ON progress.course_statistics(course_id);
