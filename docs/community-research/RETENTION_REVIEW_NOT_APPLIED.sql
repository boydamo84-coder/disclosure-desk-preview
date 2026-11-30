-- DRAFT: aggregate inventory only. Never apply/run against live without separate review.
-- Not a migration, deletion command, scheduled job or authorisation.
begin transaction read only;
select 'closed_version_review_30d' as candidate_category,count(*) as candidate_count
 from public.dd_cr2_submissions where status in ('withdrawn','rejected')
 and reviewed_at<now()-interval '30 days'
union all
select 'removed_comment_review_30d',count(*) from public.dd_cr2_comments
 where status='removed' and removed_at<now()-interval '30 days'
union all
select 'inactive_reaction_quota_48h',count(*) from dd_cr2_private.reaction_quota
 where greatest(window_started,burst_started)<now()-interval '48 hours'
union all
select 'old_audit_on_closed_version_review_only',count(*) from dd_cr2_private.audit a
 join public.dd_cr2_submissions s on s.id=a.report_id
 where s.status in ('withdrawn','rejected') and s.reviewed_at<now()-interval '90 days'
 and a.occurred_at<now()-interval '90 days'
union all
select 'old_flags_on_closed_version_review_only',count(*) from dd_cr2_private.flags f
 join public.dd_cr2_submissions s on s.id=f.report_id
 where s.status in ('withdrawn','rejected') and s.reviewed_at<now()-interval '90 days'
 and f.created_at<now()-interval '90 days'
union all
select 'resolved_safety_reports_review_90d',count(*) from dd_cr2_private.safety_reports
 where resolved_at is not null and resolved_at<now()-interval '90 days';
-- Counts are a review prompt only: no hold/appeal state or dependency closure is inferred.
rollback;
