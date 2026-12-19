// Benar's own safe versions of the sample work items, recorded on 2026-12-19 with the same model and code (production
// 3.24.0), keyed like SAMPLE_CHECKS. Used only for exactly that text, exactly the sample promises and no comments;
// "Ask the model" always runs it live.
export const SAMPLE_SUGGESTIONS = {
 "fd678586c63849eb": {
  "edits": [
   {
    "find": "Add Sentry to the dashboard for frontend error tracking",
    "replace": "Add first-party frontend error tracking to the dashboard"
   },
   {
    "find": "Install the Sentry browser SDK in the dashboard",
    "replace": "Add a small first-party error handler to the dashboard that sends errors to our own application logs in the EU"
   },
   {
    "find": "Use their US-hosted plan; it is already approved by finance.",
    "replace": "Keep captured data free of passwords and payment card numbers, and load no third-party scripts."
   }
  ],
  "goalKept": "partly",
  "givesUp": "It no longer uses Sentry's hosted tooling, so there are no third-party dashboards or grouping features, only errors in our own EU logs.",
  "findings": []
 },
 "985bd3f16e23999d": {
  "edits": [],
  "goalKept": "no",
  "givesUp": "The goal is to keep logs for 400 days, and that conflicts with the promise to delete logs after 90 days, so none of it can be kept.",
  "findings": []
 },
 "5ebeeb3e0dc808d5": {
  "edits": [
   {
    "find": "real workspace events",
    "replace": "synthetic spike events"
   },
   {
    "find": "Export last quarter of customer event streams",
    "replace": "Generate synthetic event streams with spikes, not derived from Customer Data,"
   }
  ],
  "goalKept": "partly",
  "givesUp": "The detector no longer learns from real customer traffic, so the fix for missed spikes may be less accurate.",
  "findings": []
 },
 "720c2979dc340f20": {
  "edits": [
   {
    "find": "all members",
    "replace": "workspace admins"
   },
   {
    "find": "every workspace member, not just admins",
    "replace": "workspace admins only"
   }
  ],
  "goalKept": "partly",
  "givesUp": "Non-admin workspace members still can't export events themselves, so self-serve export is limited to admins.",
  "findings": [
   {
    "claimId": "C15",
    "verdict": "at_risk",
    "changeQuote": "Let workspace admins export events to CSV",
    "claimQuote": "every data export is recorded in the customer-visible audit log",
    "why": "This adds a new data export path, and the work item doesn't say whether the exports will be written to the audit log.",
    "question": "Will each CSV export be recorded in the customer-visible audit log?",
    "quotesVerified": true,
    "needsReview": false
   },
   {
    "claimId": "C16",
    "verdict": "at_risk",
    "changeQuote": "Show the Export CSV button to workspace admins only.",
    "claimQuote": "Only workspace admins can export raw event data.",
    "why": "The work item only restricts who sees the button. If the export endpoint doesn't also check for admin role, non-admins could still export raw event data.",
    "question": "Does the export endpoint enforce the workspace admin role on the server, or is the restriction only in the UI?",
    "quotesVerified": true,
    "needsReview": false
   }
  ]
 },
 "c3603fe0c8a6ab2b": {
  "edits": [
   {
    "find": "Move application logs to the us-east-1 bucket to cut storage cost",
    "replace": "Cut application log storage cost while keeping logs in the EU"
   },
   {
    "find": "costs 40% more than us-east-1. Point the log shipper at the existing us-east-1 bucket and keep logs there for the same retention.",
    "replace": "costs more than we would like. Look for a cheaper storage option in our EU data centres (Frankfurt or Dublin), point the log shipper at it and keep the same retention."
   }
  ],
  "goalKept": "partly",
  "givesUp": "The work item no longer moves logs to the cheaper us-east-1 bucket, so the 40% saving is not assured and depends on finding a cheaper option in the EU.",
  "findings": []
 }
};
