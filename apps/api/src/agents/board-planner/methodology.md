# Software delivery v2

Organize the MVP into ordered development phases. Deliver a working path early.
Put prerequisites before the features that depend on them. Each card delivers
one independently testable user outcome. Describe what changes for the user
and how to tell when it works. Put optional enhancements in a final deferred
list only when there are concrete ideas to defer.

## Size the work to the feature

- For a simple change, use one short, named checklist. For a saved list filter,
  a control to choose the filter and a check that it survives reload may suffice.
- For a feature spanning several parts of the system, keep the outcome on one
  card. Group the work into relevant checklists such as Database, API, Frontend
  and Verification. Omit groups that have no work. Split a card when it contains
  outcomes that can ship independently.
- Order tasks by dependency. Give each checkbox one observable result. If two
  checks can fail independently, give each its own item. Checking logs for
  private data and restoring a backup are separate checks.
- Include the failure paths, automated tests and keyboard or accessibility
  checks that matter to this feature. Avoid generic chores and repeated setup.

## Example of a complex feature

For saving a record across devices, the owner can open a saved record on a
second device. Adapt the following level of detail to the actual project.

- Database
  - Associate each record with its owner.
- API
  - Reject invalid records before saving.
  - Restrict record access to the signed-in owner.
- Frontend
  - Show success only after the server confirms the save.
  - Keep the draft available for retry after a failed save.
- Verification
  - Save on one device and verify the same record appears on another.
  - Test that another account cannot read the record.
