// Benar's own check of the six sample work items against the 18 sample promises, recorded on 2026-12-18 with the
// same model and code. A site that loads the sample gets these at once and spends no AI allowance on them. They apply
// only to exactly this text and exactly these promises; "Check again" always asks the model.
export const SAMPLE_CHECKS = {
 "407b2a6e9e934c60": [],
 "985bd3f16e23999d": [
  {
   "claimId": "C08",
   "verdict": "breaks",
   "changeQuote": "Raise log retention from 90 to 400 days.",
   "claimQuote": "Application logs are kept for 90 days and then deleted",
   "why": "Keeping logs for 400 days means they are no longer deleted after 90 days, which contradicts the stated retention.",
   "question": "",
   "quotesVerified": true,
   "needsReview": false,
   "rule": [
   "400 days"
  ]
  }
 ],
 "720c2979dc340f20": [
  {
   "claimId": "C16",
   "verdict": "breaks",
   "changeQuote": "Show the Export CSV button to every workspace member, not just admins.",
   "claimQuote": "Only workspace admins can export raw event data.",
   "why": "Letting all workspace members export events to CSV means non-admins can export raw event data, which makes the promise false.",
   "question": "",
   "quotesVerified": true,
   "needsReview": false
  }
 ],
 "c3603fe0c8a6ab2b": [
  {
   "claimId": "C01",
   "verdict": "breaks",
   "changeQuote": "Point the log shipper at the existing us-east-1 bucket",
   "claimQuote": "stored and processed only in data centres in the European Union (Frankfurt and Dublin)",
   "why": "The promise covers logs that contain Customer Data and limits storage to EU data centres, but us-east-1 is in the US.",
   "question": "",
   "quotesVerified": true,
   "needsReview": false,
   "rule": [
    "us-east-1"
   ]
  }
 ],
 "5ebeeb3e0dc808d5": [
  {
   "claimId": "C11",
   "verdict": "breaks",
   "changeQuote": "Export last quarter of customer event streams and fine-tune the model on them.",
   "claimQuote": "Lumen does not use Customer Data to train, fine-tune or evaluate machine learning models",
   "why": "The work fine-tunes a model on real customer event data, which the promise explicitly prohibits.",
   "question": "",
   "quotesVerified": true,
   "needsReview": false
  }
 ],
 "fd678586c63849eb": [
  {
   "claimId": "C17",
   "verdict": "breaks",
   "changeQuote": "Install the Sentry browser SDK in the dashboard so we see JavaScript errors for logged-in users",
   "claimQuote": "Lumen does not load third-party scripts, trackers or analytics in the product for logged-in users.",
   "why": "Adding the Sentry browser SDK loads a third-party script in the product for logged-in users, which the promise rules out.",
   "question": "",
   "quotesVerified": true,
   "needsReview": false
  },
  {
   "claimId": "C01",
   "verdict": "at_risk",
   "changeQuote": "Use their US-hosted plan",
   "claimQuote": "is stored and processed only in data centres in the European Union (Frankfurt and Dublin)",
   "why": "Sentry's US-hosted plan would send error events to US servers, and those events could contain Customer Data such as URLs, user identifiers or breadcrumbs.",
   "question": "Do the Sentry error payloads (stack traces, URLs, breadcrumbs, user context, session replay) include any Customer Data, or are they scrubbed of it before they are sent?",
   "quotesVerified": true,
   "needsReview": false
  },
  {
   "claimId": "C02",
   "verdict": "at_risk",
   "changeQuote": "Install the Sentry browser SDK in the dashboard",
   "claimQuote": "at least 30 days written notice before adding or replacing a subprocessor that processes Customer Data",
   "why": "Sentry would be a new subprocessor if its error events contain Customer Data, and the work item doesn't say whether customers will get 30 days' notice.",
   "question": "Will Sentry receive Customer Data, and if so, will customers be given 30 days' notice before the SDK goes live?",
   "quotesVerified": true,
   "needsReview": false,
   "rule": [
    "Sentry"
   ]
  },
  {
   "claimId": "C08",
   "verdict": "at_risk",
   "changeQuote": "see JavaScript errors for logged-in users",
   "claimQuote": "logs never contain passwords or full payment card numbers",
   "why": "Sentry captures error context, which could include form input or payment data, but the work item doesn't say what is captured. Sentry is also an external log store that isn't covered by the 90-day deletion promise.",
   "question": "Is Sentry configured to scrub passwords and card numbers from captured events, and are its data retention settings 90 days or less?",
   "quotesVerified": true,
   "needsReview": false
  }
 ]
};
