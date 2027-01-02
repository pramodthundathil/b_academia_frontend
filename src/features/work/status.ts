/** What staff read for each state of an exam sitting. */
export const ATTEMPT_STATUS = {
  requested: 'Reschedule requested',
  approved: 'Scheduled',
  declined: 'Declined',
  missed: 'Missed',
  started: 'Taking it now',
  submitted: 'To mark',
  marked: 'Marked',
}

/** And for handed-in assignment work. */
export const SUBMISSION_STATUS = { submitted: 'To mark', returned: 'Sent back', graded: 'Marked' }
