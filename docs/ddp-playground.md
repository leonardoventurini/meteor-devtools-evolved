# DDP Playground

The Playground runs methods and observes publications on an inspected Meteor
application. It helps reproduce requests and inspect live responses on the
selected application connection. A successful response is not by itself a
security finding: interpret it against the application's intended access rules.

## Quick start

1. Open **Playground**, use **Edit in DDP Playground** on a captured method, or
   use **Probe in Playground** on a subscription.
2. Confirm the target connection, operation, endpoint name, local wait timeout,
   and encoded EJSON parameter array. Opening or editing a draft never sends it.
3. The selected application connection runs with the inspected application's
   current session.
4. Select **Run method** or **Start publication probe**.
5. Read the response, status, timing, and warnings in **Runs and results**.
   Expand **Run details** when you need the submitted request, authentication
   provenance, readiness evidence, or before-subscription baseline.

Each run is a fresh invocation and may change application or server data.
Stopping or timing out ends local waiting only; it cannot undo work already
sent to the server.

## Common recipes

### Replay a captured method

1. Open **DDP** before the application sends the method.
2. Find the outbound method and select **Edit in DDP Playground**.
3. Review the target, method name, and captured parameters in the request
   editor.
4. Select **Run method** and inspect the result.

The captured request opens as a passive draft. Selecting an observed endpoint
can replace the parameters with its latest retained example, so review them
before running.

### Call a method manually

1. Open **Playground** and select a live target connection.
2. Choose **Method** and enter its name. Suggestions include endpoints observed
   on the selected connection; you can still enter an unobserved name.
3. Enter parameters as an encoded EJSON array, such as
   `["project-id", {"$date": 0}]`.
4. Select **Run method**.

The endpoint catalog is observational, not a list of every server method. Open
**Browse observed endpoints** below the workspace to inspect provenance, older
retained examples, or endpoints that are not shown in the initial suggestions.

### Inspect a publication

1. Use **Probe in Playground** on a listed subscription, or choose
   **Publication subscription** in the request editor and enter its name and
   parameters.
2. Confirm the selected application connection. Probes run with that connection's
   current session.
3. Select **Start publication probe**.
4. Inspect readiness, captured documents, completeness warnings, and the
   before-subscription baseline under **Run details**.
5. Use **Capture current documents** when you want to sample the collection
   state again, then use **Stop local waiting** when you have enough evidence.

A shared probe stops only the handle opened by the Playground. Existing
application subscriptions remain active. Ambient publications and merged
Minimongo data mean captured documents cannot always be attributed to one
publication.

## Safety and evidence

### Execution context

Playground requests execute directly through the selected application's
connection using its current session. Methods may execute client stubs and
affect application state. Shared publication data may already exist in
Minimongo, so an unknown baseline limits claims about absence.

### Interpret results conservatively

- Method server result and writes-reflected completion are separate signals.
- Publication readiness captures collection state when the subscription marks
  ready; live documents can change afterward.
- Timeout, Stop, navigation, and disconnect end local waiting. Already
  dispatched server work can continue.
- Late evidence may enrich a run, but does not restart it.
- The Playground never automatically retries a run.

## Reference

### EJSON parameters and endpoint suggestions

Parameters are data, not JavaScript. Standard EJSON values keep their encoded
form in the panel and Meteor decodes them for dispatch. Unsupported custom types
report an error. A request can contain at most 256 KiB, with nesting depth 50
and 100,000 values.

Suggestions are scoped to the selected operation and confirmed connection.
Choosing one fills its name and latest retained captured arguments. If no sample
was retained, parameters become `[]`; samples over 4 KiB are omitted. Typing a
name manually preserves the current parameters. The catalog retains at most 500
names and three examples per name.

### Limits and recovery

| Resource                        | Limit                                             |
| ------------------------------- | ------------------------------------------------- |
| Active operations               | 3                                                 |
| Wait budget                     | 10 seconds by default; 1–60 seconds               |
| Live publication observation    | 60 seconds                                        |
| Capture per run                 | 1,000 frames, 2 MiB, 1,000 documents              |
| In-memory history               | 100 runs / 20 MiB                                 |
| Catalog per page and connection | 500 names / 3 examples per name                   |
| Panel lease                     | Renewed every 5 seconds; expires after 30 seconds |

Closing the panel eventually expires its lease even when unload cannot reach
the page. Navigation creates a new page identity; an old connection ID alone
cannot authorize execution. Limits stop local collection and qualify the
evidence; they do not reverse server effects.

Reload the inspected page to establish a fresh execution context after a
runtime failure. Re-select a live target before reusing stale drafts.
