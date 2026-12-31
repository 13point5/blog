"""Version 4: normal-size blog illustrations and technically specified figures.

All briefs are original, deterministic task descriptions. Chart values are
synthetic fixtures, not measurements from a real training run. The split holds
out complete scenarios within shared domains; it is not a claim of domain-OOD
generalization. Nothing here mutates or relabels the older icon experiments.
"""
from __future__ import annotations

from copy import deepcopy
import json
import math


VERSION = "v4"
STYLE = (
    "Make a full-size figure for a literary technology blog, with natural pen-and-ink "
    "linework on warm paper, thoughtful spacing, and enough detail to explain the subject. "
    "Use a normal illustration or diagram composition. Keep any requested text readable."
)
TECHNICAL_STYLE = (
    "Technical correctness comes before decoration. Preserve the supplied quantities, "
    "equations, labels, relationships, and arrow directions. Use clear line styles and a "
    "legend when needed; do not invent measurements or replace meaningful text with marks. "
    "Keep text cleanly inside its intended containers with inner padding. Do not overlap "
    "text, arrows, lines or borders; route connectors around labels and attach them to the "
    "correct nodes or table rows. Wrap labels or enlarge containers, and keep equations "
    "legible and unclipped."
)


def _chart(title, x_label, y_label, x, series, y_bounds, chart="line", **extra):
    categorical = any(isinstance(value, str) for value in x)
    x_axis = dict(label=x_label, values=x, scale="categorical" if categorical else "linear")
    if not categorical:
        x_axis["bounds"] = [min(x), max(x)]
    return dict(type="chart", title=title, data_source="synthetic example",
                chart=chart, x_axis=x_axis,
                y_axis=dict(label=y_label, bounds=y_bounds, scale="linear"),
                series=[dict(label=name, values=values) for name, values in series], **extra)


def _graph(title, nodes, edges, **extra):
    return dict(type="directed_graph", title=title,
                nodes=[dict(id=identifier, label=label) for identifier, label in nodes],
                edges=[dict(source=a, target=b, label=label) for a, b, label in edges], **extra)


def _state(title, names, edges, initial, terminal=()):
    return _graph(title, [(n, n) for n in names], edges,
                  diagram="statechart", initial=initial, terminal=list(terminal))


def _flow(title, nodes, edges, decisions=()):
    return _graph(title, nodes, edges, diagram="flowchart", decisions=list(decisions))


def _system(title, nodes, edges, groups=()):
    return _graph(title, nodes, edges, diagram="system_architecture", groups=list(groups))


def _schema(title, tables, relations):
    """Columns are label strings; relations explicitly name both endpoint fields."""
    return dict(type="database_schema", title=title,
                tables=[dict(name=name, columns=columns) for name, columns in tables],
                relations=[dict(from_field=a, to_field=b, cardinality="many to one")
                           for a, b in relations],
                notation="Mark PK and FK columns. Connect each FK to its referenced PK.")


def _chip(title, nodes, edges, assertions=(), **extra):
    return _graph(title, nodes, edges, diagram="conceptual_chip_block_diagram",
                  assertions=list(assertions), note="Educational logic/block diagram, not a physical fabrication layout.", **extra)


def _math(title, equations, requirements, **extra):
    return dict(type="mathematical_figure", title=title, equations=list(equations),
                requirements=list(requirements), **extra)


def _geometry(title, points, requirements, **extra):
    return dict(type="geometry", title=title, points=points,
                requirements=list(requirements), **extra)


# Every technical item is a different semantic task, not a re-rendering in a
# second size. Explicit fixture data makes visual review more than a taste vote.
TRAINING_CURVES = [
    ("Training reward and delayed held-out improvement", _chart("Reward through training", "Update", "Mean reward", [0, 100, 200, 300, 400], [("Training", [.2, .42, .58, .72, .8]), ("Held-out", [.18, .25, .43, .58, .65])], [0, 1])),
    ("Three learning-rate runs with different reward trajectories", _chart("Reward by learning rate", "Update", "Mean reward", [0, 50, 100, 150, 200], [("1e-5", [.2, .3, .42, .5, .55]), ("4e-5", [.2, .42, .62, .73, .78]), ("1e-4", [.2, .5, .58, .4, .32])], [0, 1])),
    ("KL drift with a visible checkpoint marker", _chart("Drift from base policy", "Update", "KL (nats/token)", [0, 50, 100, 150, 200], [("KL", [0, .015, .035, .06, .09])], [0, .1], annotations=[dict(x=150, text="Checkpoint")])) ,
    ("Policy entropy declining while exploration remains", _chart("Policy entropy", "Update", "Entropy (nats/token)", [0, 100, 200, 300, 400], [("Entropy", [1.4, 1.1, .9, .82, .78])], [0, 1.5])),
    ("Clipped policy-update fraction oscillating around a reference line", _chart("Clipped updates", "Update", "Clipped fraction", [0, 20, 40, 60, 80, 100], [("Fraction", [.08, .16, .12, .22, .14, .18])], [0, .3], reference_lines=[dict(y=.15, label="Reference 0.15")])) ,
    ("Rendering validity improving over successive batches", _chart("Valid rendered drawings", "Batch", "Valid fraction", [1, 2, 3, 4, 5, 6], [("Validity", [.55, .65, .73, .82, .9, .94])], [0, 1])),
    ("Output length grows and then plateaus", _chart("Output length", "Update", "Mean generated tokens", [0, 100, 200, 300, 400], [("Length", [900, 1500, 2100, 2300, 2350])], [0, 2500])),
    ("Sampling throughput falls as generation length rises", _chart("Sampling throughput", "Mean tokens per drawing", "Drawings per minute", [1000, 2000, 3000, 4000], [("Throughput", [48, 30, 21, 16])], [0, 50])),
    ("Cumulative compute use for two experimental budgets", _chart("Cumulative token use", "Update", "Million tokens", [0, 50, 100, 150, 200], [("Five samples", [0, 2, 4, 6, 8]), ("Three samples", [0, 1.2, 2.4, 3.6, 4.8])], [0, 10])),
    ("Training pipeline time divided among generation judging and updates", _chart("Time per training step", "Stage", "Seconds", ["Generate", "Render", "Judge", "Update"], [("Duration", [52, 8, 95, 12])], [0, 100], chart="bar")),
    ("Held-out reward by task category with uncertainty bars", _chart("Held-out categories", "Category", "Mean reward", ["Charts", "Systems", "Nature", "Interiors"], [("Mean", [.71, .68, .83, .79])], [0, 1], chart="bar", error_bars=dict(label="95% interval", lower=[.65, .6, .78, .72], upper=[.77, .76, .88, .86]))),
    ("Reward variance shrinks across candidate groups", _chart("Within-group reward variation", "Update", "Standard deviation", [0, 100, 200, 300, 400], [("SD", [.18, .15, .11, .09, .08])], [0, .2])),
    ("Training loss improves while validation loss turns upward", _chart("An overfitting example", "Epoch", "Loss", [0, 1, 2, 3, 4, 5], [("Training", [1.4, 1.0, .75, .55, .4, .3]), ("Validation", [1.45, 1.1, .9, .86, .95, 1.08])], [0, 1.6], annotations=[dict(x=3, text="Lowest validation loss")])) ,
    ("A scatterplot of quality versus policy drift", _chart("Reward versus KL", "KL (nats/token)", "Held-out reward", [.01, .03, .05, .08, .13], [("Checkpoints", [.4, .55, .68, .72, .69])], [0, 1], chart="scatter", point_labels=["A", "B", "C", "D", "E"])),
    ("Warmup followed by a decreasing learning-rate schedule", _chart("Learning-rate schedule", "Update", "Learning rate", [0, 50, 100, 200, 300, 400], [("Rate", [0, .00002, .00004, .00003, .00001, 0])], [0, .00004])),
    ("Gradient norms with two explicitly marked spikes", _chart("Gradient norm", "Update", "L2 norm", [0, 10, 20, 30, 40, 50, 60], [("Norm", [1.1, 1.3, 4.8, 1.4, 1.2, 3.6, 1.1])], [0, 5], annotations=[dict(x=20, text="Spike 1"), dict(x=50, text="Spike 2")])) ,
]
HELDOUT_CURVES = [
    ("Curriculum transition causes a temporary reward dip before recovery", _chart("Curriculum transition", "Update", "Mean reward", [0, 80, 160, 240, 320, 400], [("Reward", [.3, .5, .7, .46, .64, .81])], [0, 1], annotations=[dict(x=240, text="Harder curriculum")])) ,
    ("Return percentiles widen before converging", _chart("Return distribution", "Update", "Episode return", [0, 100, 200, 300], [("10th percentile", [5, 8, 20, 38]), ("Median", [15, 28, 40, 48]), ("90th percentile", [25, 46, 56, 59])], [0, 60])),
    ("Four ablations compared by independent win rate", _chart("Ablation study", "Variant", "Win rate", ["Base", "No repeats", "No rubric split", "Full method"], [("Win rate", [.5, .57, .61, .69])], [0, 1], chart="bar")),
    ("Two sampling configurations compared by reward over elapsed time", _chart("Reward versus elapsed time", "Elapsed minutes", "Held-out reward", [0, 10, 20, 30, 40], [("Fast sampler", [.2, .4, .59, .66, .71]), ("Large group", [.2, .3, .48, .65, .76])], [0, 1])),
]

STATECHARTS = [
    ("A training job with pause and evaluation states", _state("Training job", ["Queued", "Training", "Evaluating", "Paused", "Complete", "Failed"], [("Queued", "Training", "start"), ("Training", "Evaluating", "checkpoint"), ("Evaluating", "Training", "continue"), ("Training", "Paused", "pause"), ("Paused", "Training", "resume"), ("Evaluating", "Complete", "target reached"), ("Training", "Failed", "error")], "Queued", ["Complete", "Failed"])),
    ("A connection that retries after disconnection", _state("Connection lifecycle", ["Disconnected", "Connecting", "Connected", "Backoff"], [("Disconnected", "Connecting", "connect"), ("Connecting", "Connected", "success"), ("Connecting", "Backoff", "timeout"), ("Backoff", "Connecting", "timer"), ("Connected", "Disconnected", "close")], "Disconnected")),
    ("An editorial review cycle with explicit revisions", _state("Article review", ["Draft", "Review", "Revision", "Approved", "Published"], [("Draft", "Review", "submit"), ("Review", "Revision", "changes requested"), ("Revision", "Review", "resubmit"), ("Review", "Approved", "approve"), ("Approved", "Published", "publish")], "Draft", ["Published"])),
    ("A file upload with verification and retry", _state("Upload lifecycle", ["Ready", "Uploading", "Verifying", "Stored", "Retry"], [("Ready", "Uploading", "begin"), ("Uploading", "Verifying", "bytes sent"), ("Verifying", "Stored", "valid"), ("Uploading", "Retry", "connection lost"), ("Verifying", "Retry", "invalid"), ("Retry", "Uploading", "retry")], "Ready", ["Stored"])),
    ("A cafe order progressing through preparation", _state("Cafe order", ["Placed", "Paid", "Preparing", "Ready", "Collected", "Cancelled"], [("Placed", "Paid", "payment"), ("Paid", "Preparing", "barista starts"), ("Preparing", "Ready", "finished"), ("Ready", "Collected", "pickup"), ("Placed", "Cancelled", "cancel")], "Placed", ["Collected", "Cancelled"])),
    ("An elevator operating between idle movement and open doors", _state("Elevator controller", ["Idle", "MovingUp", "MovingDown", "DoorsOpen"], [("Idle", "MovingUp", "request above"), ("Idle", "MovingDown", "request below"), ("MovingUp", "DoorsOpen", "arrive"), ("MovingDown", "DoorsOpen", "arrive"), ("DoorsOpen", "Idle", "doors close")], "Idle")),
    ("A batch worker using leases to return unfinished work", _state("Worker task", ["Available", "Leased", "Executing", "Acknowledged"], [("Available", "Leased", "claim"), ("Leased", "Executing", "start"), ("Executing", "Acknowledged", "success"), ("Leased", "Available", "lease expires"), ("Executing", "Available", "lease expires")], "Available", ["Acknowledged"])),
    ("An online session with an idle timeout", _state("Session lifecycle", ["SignedOut", "Active", "Idle", "Expired"], [("SignedOut", "Active", "sign in"), ("Active", "Idle", "no activity"), ("Idle", "Active", "activity"), ("Idle", "Expired", "timeout"), ("Expired", "Active", "sign in"), ("Active", "SignedOut", "sign out")], "SignedOut")),
    ("A camera switching among focus capture and saving", _state("Camera shutter", ["Idle", "Focusing", "Exposing", "Saving"], [("Idle", "Focusing", "half press"), ("Focusing", "Exposing", "full press"), ("Exposing", "Saving", "exposure ends"), ("Saving", "Idle", "file saved"), ("Focusing", "Idle", "release")], "Idle")),
    ("A greenhouse vent with hysteresis", _state("Vent controller", ["Closed", "Opening", "Open", "Closing"], [("Closed", "Opening", "temperature > 28 C"), ("Opening", "Open", "limit reached"), ("Open", "Closing", "temperature < 24 C"), ("Closing", "Closed", "limit reached")], "Closed")),
    ("A document editor tracking unsaved changes", _state("Editor document", ["Clean", "Dirty", "Saving", "SaveError"], [("Clean", "Dirty", "edit"), ("Dirty", "Saving", "save"), ("Saving", "Clean", "success"), ("Saving", "SaveError", "failure"), ("SaveError", "Saving", "retry"), ("SaveError", "Dirty", "continue editing")], "Clean")),
    ("A parcel moving through fulfillment and delivery", _state("Parcel journey", ["Packed", "Dispatched", "InTransit", "OutForDelivery", "Delivered", "DeliveryAttempted"], [("Packed", "Dispatched", "handoff"), ("Dispatched", "InTransit", "depart"), ("InTransit", "OutForDelivery", "local depot"), ("OutForDelivery", "Delivered", "received"), ("OutForDelivery", "DeliveryAttempted", "unavailable"), ("DeliveryAttempted", "OutForDelivery", "next attempt")], "Packed", ["Delivered"])),
    ("A notebook kernel supporting interruption and restart", _state("Notebook kernel", ["Stopped", "Idle", "Busy", "Interrupted", "Restarting"], [("Stopped", "Idle", "launch"), ("Idle", "Busy", "run cell"), ("Busy", "Idle", "finish"), ("Busy", "Interrupted", "interrupt"), ("Interrupted", "Idle", "ready"), ("Idle", "Restarting", "restart"), ("Restarting", "Idle", "initialized")], "Stopped")),
    ("A game character with walking jumping and landing", _state("Character movement", ["Standing", "Walking", "Jumping", "Falling"], [("Standing", "Walking", "move"), ("Walking", "Standing", "stop"), ("Standing", "Jumping", "jump"), ("Walking", "Jumping", "jump"), ("Jumping", "Falling", "vertical velocity <= 0"), ("Falling", "Standing", "ground contact")], "Standing")),
    ("A print queue with a paper-out recovery path", _state("Print job", ["Queued", "Printing", "WaitingForPaper", "Finished", "Aborted"], [("Queued", "Printing", "start"), ("Printing", "WaitingForPaper", "paper empty"), ("WaitingForPaper", "Printing", "paper loaded"), ("Printing", "Finished", "last page"), ("Queued", "Aborted", "cancel")], "Queued", ["Finished", "Aborted"])),
    ("An experiment reservation that can expire before use", _state("Lab reservation", ["Requested", "Confirmed", "InUse", "Released", "Expired"], [("Requested", "Confirmed", "approve"), ("Confirmed", "InUse", "check in"), ("InUse", "Released", "check out"), ("Confirmed", "Expired", "missed start window")], "Requested", ["Released", "Expired"])),
]
HELDOUT_STATECHARTS = [
    ("A checkpoint artifact verified before promotion and retirement", _state("Checkpoint artifact", ["Writing", "Verifying", "Candidate", "Promoted", "Retired", "Rejected"], [("Writing", "Verifying", "write complete"), ("Verifying", "Candidate", "checks pass"), ("Verifying", "Rejected", "checks fail"), ("Candidate", "Promoted", "selected"), ("Candidate", "Retired", "retention limit"), ("Promoted", "Retired", "superseded")], "Writing", ["Retired", "Rejected"])),
    ("An irrigation zone with soak time and a rain override", _state("Irrigation cycle", ["Dry", "Watering", "Soaking", "Satisfied", "RainHold"], [("Dry", "Watering", "start"), ("Watering", "Soaking", "dose complete"), ("Soaking", "Watering", "soak complete: still dry"), ("Soaking", "Satisfied", "soak complete: moist enough"), ("Dry", "RainHold", "rain detected"), ("Watering", "RainHold", "rain detected: stop watering"), ("Soaking", "RainHold", "rain detected"), ("RainHold", "Soaking", "rain cleared: soak before moisture check")], "Dry", ["Satisfied"])),
    ("A library loan that supports renewal and an overdue state", _state("Library loan", ["Available", "OnLoan", "Overdue", "Returned"], [("Available", "OnLoan", "checkout"), ("OnLoan", "OnLoan", "renew"), ("OnLoan", "Overdue", "due date passes"), ("OnLoan", "Returned", "return"), ("Overdue", "Returned", "return"), ("Returned", "Available", "reshelve")], "Available")),
    ("A staged data migration with rollback before finalization", _state("Migration lifecycle", ["Planned", "Copying", "Validating", "Cutover", "Finalized", "RolledBack"], [("Planned", "Copying", "start"), ("Copying", "Validating", "copy complete"), ("Validating", "Cutover", "checks pass"), ("Validating", "RolledBack", "checks fail"), ("Cutover", "Finalized", "accept"), ("Cutover", "RolledBack", "revert")], "Planned", ["Finalized", "RolledBack"])),
]

FLOWCHARTS = [
    ("A data-cleaning pipeline that separates invalid records", _flow("Clean tabular data", [("a", "Read rows"), ("b", "Required fields present?"), ("c", "Quarantine row"), ("d", "Normalize types"), ("e", "Write clean rows")], [("a", "b", ""), ("b", "c", "No"), ("b", "d", "Yes"), ("d", "e", "")], ["b"])),
    ("A binary-search decision loop over a sorted array", _flow("Binary search", [("a", "Set lo=0, hi=n-1"), ("b", "lo <= hi?"), ("c", "mid=floor((lo+hi)/2)"), ("d", "a[mid] == target?"), ("e", "a[mid] < target?"), ("f", "lo=mid+1"), ("g", "hi=mid-1"), ("h", "Return mid"), ("i", "Not found")], [("a", "b", ""), ("b", "c", "Yes"), ("b", "i", "No"), ("c", "d", ""), ("d", "h", "Yes"), ("d", "e", "No"), ("e", "f", "Yes"), ("e", "g", "No"), ("f", "b", ""), ("g", "b", "")], ["b", "d", "e"])),
    ("A CI pipeline that publishes only after two checks", _flow("Build and publish", [("a", "Checkout"), ("b", "Build"), ("c", "Build passes?"), ("d", "Run tests"), ("e", "Tests pass?"), ("f", "Publish artifact"), ("g", "Report failure")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "Yes"), ("c", "g", "No"), ("d", "e", ""), ("e", "f", "Yes"), ("e", "g", "No")], ["c", "e"])),
    ("A cache lookup with a miss path", _flow("Read-through cache", [("a", "Receive key"), ("b", "Key cached?"), ("c", "Return cached value"), ("d", "Read database"), ("e", "Populate cache"), ("f", "Return value")], [("a", "b", ""), ("b", "c", "Yes"), ("b", "d", "No"), ("d", "e", ""), ("e", "f", "")], ["b"])),
    ("A CSV import preview before confirmation", _flow("Import CSV", [("a", "Choose file"), ("b", "Parse CSV"), ("c", "Columns match?"), ("d", "Show mapping editor"), ("e", "Preview rows"), ("f", "Confirm import"), ("g", "Commit rows")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "No"), ("d", "e", ""), ("c", "e", "Yes"), ("e", "f", ""), ("f", "g", "")], ["c"])),
    ("A request validator with rate and input checks", _flow("Request admission", [("a", "Receive request"), ("b", "Input valid?"), ("c", "Reject invalid input"), ("d", "Capacity available?"), ("e", "Queue request"), ("f", "Process request")], [("a", "b", ""), ("b", "c", "No"), ("b", "d", "Yes"), ("d", "e", "No"), ("d", "f", "Yes"), ("e", "f", "worker available")], ["b", "d"])),
    ("A bounded retry procedure with exponential waiting", _flow("Retry up to three attempts", [("a", "attempt=1"), ("b", "Run operation"), ("c", "Succeeded?"), ("d", "Return success"), ("e", "attempt < 3?"), ("f", "Wait 2^(attempt-1) seconds"), ("g", "attempt=attempt+1"), ("h", "Return failure")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "Yes"), ("c", "e", "No"), ("e", "f", "Yes"), ("e", "h", "No"), ("f", "g", ""), ("g", "b", "")], ["c", "e"])),
    ("A running average updated from a stream", _flow("Online mean", [("a", "n=0, mean=0"), ("b", "Another value x?"), ("c", "n=n+1"), ("d", "mean=mean+(x-mean)/n"), ("e", "Report mean if n>0")], [("a", "b", ""), ("b", "c", "Yes"), ("c", "d", ""), ("d", "b", ""), ("b", "e", "No")], ["b"])),
    ("A package fulfillment flow with a stock branch", _flow("Fulfill order", [("a", "Read paid order"), ("b", "Items in stock?"), ("c", "Reserve stock"), ("d", "Pick and pack"), ("e", "Create shipment"), ("f", "Backorder notice")], [("a", "b", ""), ("b", "c", "Yes"), ("b", "f", "No"), ("c", "d", ""), ("d", "e", "")], ["b"])),
    ("A document search pipeline from query to ranked results", _flow("Document search", [("a", "User query"), ("b", "Normalize query"), ("c", "Retrieve candidates"), ("d", "Rank candidates"), ("e", "Apply access filter"), ("f", "Show results")], [("a", "b", ""), ("b", "c", ""), ("c", "d", ""), ("d", "e", ""), ("e", "f", "")])) ,
    ("A reproducible dataset split before model fitting", _flow("Train and evaluate", [("a", "Collect examples"), ("b", "Deduplicate groups"), ("c", "Freeze train/test split"), ("d", "Fit on train only"), ("e", "Evaluate on test"), ("f", "Report metrics")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "train"), ("c", "e", "held-out"), ("d", "e", "model"), ("e", "f", "")])) ,
    ("A screenshot generation pipeline that preserves failed renders", _flow("Render and inspect", [("a", "Generate drawing"), ("b", "Validate syntax"), ("c", "Syntax valid?"), ("d", "Render image"), ("e", "Save image and metrics"), ("f", "Save failure record"), ("g", "Render succeeded?")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "Yes"), ("c", "f", "No"), ("d", "g", ""), ("g", "e", "Yes"), ("g", "f", "No")], ["c", "g"])),
    ("A topological-order procedure using an indegree queue", _flow("Kahn's algorithm", [("a", "Compute indegrees"), ("b", "Queue zero-indegree nodes"), ("c", "Queue empty?"), ("d", "Pop node and append to order"), ("e", "Decrease outgoing neighbors' indegrees"), ("f", "Enqueue new zero-indegree nodes"), ("g", "Processed all nodes?"), ("h", "Return order"), ("i", "Cycle detected")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "No"), ("d", "e", ""), ("e", "f", ""), ("f", "c", ""), ("c", "g", "Yes"), ("g", "h", "Yes"), ("g", "i", "No")], ["c", "g"])),
    ("An event ingestion path with schema rejection", _flow("Event ingestion", [("a", "Receive event"), ("b", "Schema valid?"), ("c", "Send to dead-letter queue"), ("d", "Append to event log"), ("e", "Acknowledge producer"), ("f", "Update materialized view")], [("a", "b", ""), ("b", "c", "No"), ("b", "d", "Yes"), ("d", "e", ""), ("d", "f", "async")], ["b"])),
    ("A simple finite-difference gradient check", _flow("Check one derivative", [("a", "Choose x and epsilon"), ("b", "Compute f(x+epsilon) and f(x-epsilon)"), ("c", "g_num=(f(x+epsilon)-f(x-epsilon))/(2*epsilon)"), ("d", "Compare with analytic g"), ("e", "Within tolerance?"), ("f", "Pass"), ("g", "Inspect derivative")], [("a", "b", ""), ("b", "c", ""), ("c", "d", ""), ("d", "e", ""), ("e", "f", "Yes"), ("e", "g", "No")], ["e"])),
    ("An image asset pipeline with separate source and thumbnail outputs", _flow("Prepare blog image", [("a", "Original drawing"), ("b", "Validate artwork"), ("c", "Save source"), ("d", "Rasterize full image"), ("e", "Create thumbnail"), ("f", "Publish metadata")], [("a", "b", ""), ("b", "c", ""), ("b", "d", ""), ("d", "e", ""), ("c", "f", "source path"), ("e", "f", "thumbnail path")])) ,
]
HELDOUT_FLOWCHARTS = [
    ("A dependency-aware job scheduler with blocked and ready jobs", _flow("Schedule dependency graph", [("a", "Load unfinished jobs"), ("b", "Dependencies satisfied?"), ("c", "Keep blocked"), ("d", "Worker slot available?"), ("e", "Keep ready"), ("f", "Launch job"), ("g", "Mark completion and reconsider dependents")], [("a", "b", ""), ("b", "c", "No"), ("c", "b", "dependency completes: recheck"), ("b", "d", "Yes"), ("d", "e", "No"), ("e", "d", "worker becomes available: recheck"), ("d", "f", "Yes"), ("f", "g", "success"), ("g", "b", "dependents")], ["b", "d"])),
    ("An inventory reconciliation that compares counted and recorded quantities", _flow("Reconcile inventory", [("a", "Read physical count"), ("b", "Read recorded count"), ("c", "Counts match?"), ("d", "Mark reconciled"), ("e", "Review discrepancy"), ("f", "Approve adjustment?"), ("g", "Apply adjustment"), ("h", "Leave unresolved")], [("a", "c", ""), ("b", "c", ""), ("c", "d", "Yes"), ("c", "e", "No"), ("e", "f", ""), ("f", "g", "Yes"), ("f", "h", "No"), ("g", "d", "")], ["c", "f"])),
    ("A chart-quality review that distinguishes data accuracy from style", _flow("Review a chart", [("a", "Read supplied data"), ("b", "Check plotted values and axes"), ("c", "Numerically correct?"), ("d", "Reject and explain error"), ("e", "Check labels and legend"), ("f", "Assess readability"), ("g", "Record review")], [("a", "b", ""), ("b", "c", ""), ("c", "d", "No"), ("c", "e", "Yes"), ("e", "f", ""), ("f", "g", "")], ["c"])),
]

SYSTEMS = [
    ("A queued model-training service with separate artifact storage", _system("Training service", [("ui", "Web client"), ("api", "Job API"), ("q", "Job queue"), ("w", "GPU workers"), ("db", "Job database"), ("s", "Artifact store")], [("ui", "api", "submit / inspect"), ("api", "q", "enqueue"), ("api", "db", "metadata"), ("q", "w", "tasks"), ("w", "s", "checkpoints"), ("w", "db", "status")])) ,
    ("A static blog served through a cache with a build pipeline", _system("Blog delivery", [("git", "Content repository"), ("build", "Build worker"), ("store", "Static origin"), ("cdn", "Edge cache"), ("reader", "Reader")], [("git", "build", "content change"), ("build", "store", "generated files"), ("store", "cdn", "cache fill"), ("cdn", "reader", "page response")])) ,
    ("A chat application with realtime delivery and durable history", _system("Chat service", [("a", "Client A"), ("b", "Client B"), ("g", "Realtime gateway"), ("m", "Message service"), ("l", "Message log"), ("db", "History database")], [("a", "g", "send"), ("g", "m", "message"), ("m", "l", "append"), ("l", "db", "persist"), ("l", "g", "delivery event"), ("g", "b", "deliver")])) ,
    ("A metrics pipeline with a separate dashboard query path", _system("Metrics platform", [("app", "Applications"), ("agent", "Collectors"), ("ingest", "Ingestion service"), ("ts", "Time-series store"), ("query", "Query API"), ("dash", "Dashboard")], [("app", "agent", "metrics"), ("agent", "ingest", "batches"), ("ingest", "ts", "write"), ("dash", "query", "query"), ("ts", "query", "results"), ("query", "dash", "series")])) ,
    ("A search index refreshed independently of user queries", _system("Search architecture", [("src", "Documents"), ("idx", "Indexer"), ("store", "Search index"), ("api", "Search API"), ("ui", "Search UI")], [("src", "idx", "changes"), ("idx", "store", "index updates"), ("ui", "api", "query"), ("api", "store", "lookup"), ("store", "api", "ranked matches"), ("api", "ui", "results")])) ,
    ("A feature-store system with offline and online paths", _system("Feature platform", [("raw", "Raw events"), ("batch", "Batch transforms"), ("off", "Offline features"), ("stream", "Stream transforms"), ("on", "Online features"), ("train", "Training"), ("serve", "Inference")], [("raw", "batch", "history"), ("batch", "off", "tables"), ("off", "train", "training features"), ("raw", "stream", "new events"), ("stream", "on", "fresh values"), ("on", "serve", "lookup")])) ,
    ("A model inference service with batching and health monitoring", _system("Inference serving", [("client", "Clients"), ("router", "Request router"), ("batch", "Batcher"), ("models", "Model replicas"), ("metrics", "Metrics service")], [("client", "router", "requests"), ("router", "batch", "route"), ("batch", "models", "batches"), ("models", "router", "predictions"), ("router", "client", "responses"), ("models", "metrics", "latency / health")])) ,
    ("A bookstore checkout with asynchronous fulfillment", _system("Bookstore backend", [("web", "Storefront"), ("order", "Order service"), ("stock", "Inventory service"), ("pay", "Payment adapter"), ("events", "Order events"), ("ship", "Fulfillment worker")], [("web", "order", "checkout"), ("order", "stock", "reserve books"), ("order", "pay", "request payment"), ("order", "events", "paid order"), ("events", "ship", "fulfill")])) ,
    ("A photo-processing service with original and derived assets", _system("Photo pipeline", [("upload", "Upload API"), ("orig", "Original store"), ("q", "Transform queue"), ("worker", "Image workers"), ("derived", "Derived store"), ("cdn", "Delivery cache")], [("upload", "orig", "original"), ("upload", "q", "transform task"), ("orig", "worker", "source bytes"), ("q", "worker", "tasks"), ("worker", "derived", "variants"), ("derived", "cdn", "image responses")])) ,
    ("A change-data-capture pipeline into an analytical warehouse", _system("Operational to analytical data", [("db", "Operational database"), ("log", "Change log"), ("cdc", "CDC reader"), ("stream", "Event stream"), ("load", "Warehouse loader"), ("wh", "Warehouse")], [("db", "log", "commits"), ("log", "cdc", "changes"), ("cdc", "stream", "records"), ("stream", "load", "batches"), ("load", "wh", "merge")])) ,
    ("A notebook platform separating control and compute", _system("Notebook platform", [("browser", "Browser"), ("control", "Session controller"), ("pods", "Kernel workers"), ("fs", "Workspace storage"), ("meta", "Session metadata")], [("browser", "control", "create session"), ("control", "pods", "start kernel"), ("browser", "pods", "execute cells"), ("pods", "fs", "read / write files"), ("control", "meta", "lifecycle")])) ,
    ("An event-driven notification service with multiple channels", _system("Notification delivery", [("events", "Domain events"), ("rules", "Preference rules"), ("q", "Delivery queues"), ("email", "Email worker"), ("push", "Push worker"), ("audit", "Delivery log")], [("events", "rules", "events"), ("rules", "q", "channel jobs"), ("q", "email", "email jobs"), ("q", "push", "push jobs"), ("email", "audit", "outcomes"), ("push", "audit", "outcomes")])) ,
    ("A sensor fleet with local buffering before cloud ingestion", _system("Sensor telemetry", [("sensor", "Sensors"), ("edge", "Edge gateway"), ("buffer", "Local buffer"), ("ingest", "Cloud ingestion"), ("store", "Measurement store"), ("view", "Explorer")], [("sensor", "edge", "readings"), ("edge", "buffer", "append"), ("buffer", "ingest", "upload when connected"), ("ingest", "store", "persist"), ("store", "view", "query results")])) ,
    ("A document collaboration service with snapshots and operations", _system("Collaborative documents", [("a", "Editor A"), ("b", "Editor B"), ("sync", "Sync service"), ("ops", "Operation log"), ("snap", "Snapshot worker"), ("store", "Snapshot store")], [("a", "sync", "edits"), ("b", "sync", "edits"), ("sync", "a", "remote operations"), ("sync", "b", "remote operations"), ("sync", "ops", "append"), ("ops", "snap", "replay"), ("snap", "store", "snapshot")])) ,
    ("A batch analytics scheduler with dependency metadata", _system("Batch analytics", [("scheduler", "Scheduler"), ("graph", "Dependency graph"), ("queue", "Task queue"), ("workers", "Compute workers"), ("data", "Data lake"), ("status", "Run history")], [("graph", "scheduler", "ready dependencies"), ("scheduler", "queue", "tasks"), ("queue", "workers", "work"), ("data", "workers", "inputs"), ("workers", "data", "outputs"), ("workers", "status", "results"), ("status", "scheduler", "completion")])) ,
    ("An API service with separate read replicas and a write primary", _system("Read/write separation", [("client", "Client"), ("api", "API service"), ("primary", "Write primary"), ("replica", "Read replica"), ("cache", "Read cache")], [("client", "api", "requests"), ("api", "primary", "writes"), ("primary", "replica", "replication"), ("api", "cache", "cached reads"), ("api", "replica", "cache-miss reads")])) ,
]
HELDOUT_SYSTEMS = [
    ("A map service that builds tiles from geospatial updates", _system("Map tiles", [("source", "Geospatial updates"), ("build", "Tile builder"), ("index", "Feature index"), ("tiles", "Tile store"), ("edge", "Edge cache"), ("map", "Map client")], [("source", "build", "changes"), ("source", "index", "features"), ("build", "tiles", "tiles"), ("tiles", "edge", "cache fill"), ("edge", "map", "tile response"), ("index", "map", "search results")])) ,
    ("An experiment registry linking configurations datasets and evaluations", _system("Experiment registry", [("ui", "Research UI"), ("reg", "Registry API"), ("configs", "Configuration store"), ("data", "Dataset catalog"), ("runs", "Run metadata"), ("eval", "Evaluation service"), ("art", "Artifact store")], [("ui", "reg", "create experiment"), ("reg", "configs", "configuration"), ("reg", "data", "dataset version"), ("reg", "runs", "run record"), ("runs", "eval", "completed checkpoint"), ("art", "eval", "model artifact"), ("eval", "runs", "evaluation metrics")])) ,
    ("A museum guide app with offline exhibit content and later synchronization", _system("Offline museum guide", [("cms", "Exhibit CMS"), ("pack", "Content pack builder"), ("origin", "Pack origin"), ("app", "Guide app"), ("local", "Local exhibit store"), ("sync", "Progress sync API")], [("cms", "pack", "exhibits"), ("pack", "origin", "versioned pack"), ("origin", "app", "download"), ("app", "local", "offline content"), ("local", "app", "read exhibit"), ("app", "sync", "progress when online")])) ,
]

DATABASES = [
    ("A bookstore schema with orders and order lines", _schema("Bookstore", [("Customer", ["customer_id PK", "name"]), ("Book", ["book_id PK", "title", "price"]), ("Order", ["order_id PK", "customer_id FK", "placed_at"]), ("OrderLine", ["order_id PK FK", "book_id PK FK", "quantity"] )], [("Order.customer_id", "Customer.customer_id"), ("OrderLine.order_id", "Order.order_id"), ("OrderLine.book_id", "Book.book_id")])) ,
    ("A project tracker with tasks assigned to users", _schema("Project tracker", [("Project", ["project_id PK", "name"]), ("User", ["user_id PK", "display_name"]), ("Task", ["task_id PK", "project_id FK", "assignee_id FK", "title", "status"])], [("Task.project_id", "Project.project_id"), ("Task.assignee_id", "User.user_id")])) ,
    ("A cafe menu and sales schema", _schema("Cafe sales", [("MenuItem", ["item_id PK", "name", "unit_price"]), ("Sale", ["sale_id PK", "sold_at"]), ("SaleLine", ["sale_id PK FK", "item_id PK FK", "quantity"])], [("SaleLine.sale_id", "Sale.sale_id"), ("SaleLine.item_id", "MenuItem.item_id")])) ,
    ("An experiment tracking schema with checkpoint evaluations", _schema("Training experiments", [("Experiment", ["experiment_id PK", "name"]), ("Run", ["run_id PK", "experiment_id FK", "seed"]), ("Checkpoint", ["checkpoint_id PK", "run_id FK", "step"]), ("Evaluation", ["evaluation_id PK", "checkpoint_id FK", "metric_name", "metric_value"])], [("Run.experiment_id", "Experiment.experiment_id"), ("Checkpoint.run_id", "Run.run_id"), ("Evaluation.checkpoint_id", "Checkpoint.checkpoint_id")])) ,
    ("A course enrollment schema with a many-to-many join", _schema("Course enrollment", [("Student", ["student_id PK", "name"]), ("Course", ["course_id PK", "title"]), ("Enrollment", ["student_id PK FK", "course_id PK FK", "enrolled_at"])], [("Enrollment.student_id", "Student.student_id"), ("Enrollment.course_id", "Course.course_id")])) ,
    ("A museum collection schema linking works to exhibitions", _schema("Museum collection", [("Artist", ["artist_id PK", "name"]), ("Work", ["work_id PK", "artist_id FK", "title"]), ("Exhibition", ["exhibition_id PK", "title"]), ("ExhibitItem", ["exhibition_id PK FK", "work_id PK FK", "room"])], [("Work.artist_id", "Artist.artist_id"), ("ExhibitItem.exhibition_id", "Exhibition.exhibition_id"), ("ExhibitItem.work_id", "Work.work_id")])) ,
    ("A blog publishing schema with tags", _schema("Blog publishing", [("Author", ["author_id PK", "name"]), ("Post", ["post_id PK", "author_id FK", "title"]), ("Tag", ["tag_id PK", "label"]), ("PostTag", ["post_id PK FK", "tag_id PK FK"])], [("Post.author_id", "Author.author_id"), ("PostTag.post_id", "Post.post_id"), ("PostTag.tag_id", "Tag.tag_id")])) ,
    ("A garden planner schema with plantings and beds", _schema("Garden planner", [("Species", ["species_id PK", "name"]), ("Bed", ["bed_id PK", "location"]), ("Planting", ["planting_id PK", "species_id FK", "bed_id FK", "planted_on"])], [("Planting.species_id", "Species.species_id"), ("Planting.bed_id", "Bed.bed_id")])) ,
    ("A desk equipment inventory with maintenance records", _schema("Equipment inventory", [("Location", ["location_id PK", "room"]), ("Device", ["device_id PK", "location_id FK", "model"]), ("Maintenance", ["maintenance_id PK", "device_id FK", "performed_at", "notes"])], [("Device.location_id", "Location.location_id"), ("Maintenance.device_id", "Device.device_id")])) ,
    ("A hotel booking schema with room stays", _schema("Hotel bookings", [("Guest", ["guest_id PK", "name"]), ("Room", ["room_id PK", "room_number"]), ("Booking", ["booking_id PK", "guest_id FK", "room_id FK", "check_in", "check_out"])], [("Booking.guest_id", "Guest.guest_id"), ("Booking.room_id", "Room.room_id")])) ,
    ("A photo archive with album membership", _schema("Photo archive", [("Photo", ["photo_id PK", "captured_at", "path"]), ("Album", ["album_id PK", "title"]), ("AlbumPhoto", ["album_id PK FK", "photo_id PK FK", "position"])], [("AlbumPhoto.album_id", "Album.album_id"), ("AlbumPhoto.photo_id", "Photo.photo_id")])) ,
    ("A scientific sample catalog with measurements", _schema("Sample catalog", [("Study", ["study_id PK", "title"]), ("Sample", ["sample_id PK", "study_id FK", "collected_at"]), ("Measurement", ["measurement_id PK", "sample_id FK", "variable", "value", "unit"])], [("Sample.study_id", "Study.study_id"), ("Measurement.sample_id", "Sample.sample_id")])) ,
    ("A theater ticketing schema with performances and seats", _schema("Theater tickets", [("Show", ["show_id PK", "title"]), ("Performance", ["performance_id PK", "show_id FK", "starts_at"]), ("Seat", ["seat_id PK", "row_label", "seat_number"]), ("Ticket", ["ticket_id PK", "performance_id FK", "seat_id FK"])], [("Performance.show_id", "Show.show_id"), ("Ticket.performance_id", "Performance.performance_id"), ("Ticket.seat_id", "Seat.seat_id")])) ,
    ("A bicycle rental schema with return events", _schema("Bicycle rentals", [("Rider", ["rider_id PK", "name"]), ("Bicycle", ["bicycle_id PK", "model"]), ("Rental", ["rental_id PK", "rider_id FK", "bicycle_id FK", "started_at", "returned_at nullable"])], [("Rental.rider_id", "Rider.rider_id"), ("Rental.bicycle_id", "Bicycle.bicycle_id")])) ,
    ("A workflow history schema with step attempts", _schema("Workflow history", [("Workflow", ["workflow_id PK", "name"]), ("Execution", ["execution_id PK", "workflow_id FK", "started_at"]), ("StepAttempt", ["attempt_id PK", "execution_id FK", "step_name", "attempt_number", "status"])], [("Execution.workflow_id", "Workflow.workflow_id"), ("StepAttempt.execution_id", "Execution.execution_id")])) ,
    ("A podcast catalog with guests on episodes", _schema("Podcast catalog", [("Series", ["series_id PK", "title"]), ("Episode", ["episode_id PK", "series_id FK", "title"]), ("Guest", ["guest_id PK", "name"]), ("Appearance", ["episode_id PK FK", "guest_id PK FK"])], [("Episode.series_id", "Series.series_id"), ("Appearance.episode_id", "Episode.episode_id"), ("Appearance.guest_id", "Guest.guest_id")])) ,
]
HELDOUT_DATABASES = [
    ("An astronomy observation schema joining instruments targets and sessions", _schema("Astronomy observations", [("Instrument", ["instrument_id PK", "name"]), ("Target", ["target_id PK", "catalog_name"]), ("Session", ["session_id PK", "instrument_id FK", "night"]), ("Observation", ["observation_id PK", "session_id FK", "target_id FK", "exposure_seconds"])], [("Session.instrument_id", "Instrument.instrument_id"), ("Observation.session_id", "Session.session_id"), ("Observation.target_id", "Target.target_id")])) ,
    ("A volunteer rota schema with shift assignments", _schema("Volunteer rota", [("Volunteer", ["volunteer_id PK", "name"]), ("Event", ["event_id PK", "title"]), ("Shift", ["shift_id PK", "event_id FK", "starts_at", "ends_at"]), ("Assignment", ["shift_id PK FK", "volunteer_id PK FK", "role"])], [("Shift.event_id", "Event.event_id"), ("Assignment.shift_id", "Shift.shift_id"), ("Assignment.volunteer_id", "Volunteer.volunteer_id")])) ,
    ("A recipe ingredient schema with units on the join table", _schema("Recipe pantry", [("Recipe", ["recipe_id PK", "title"]), ("Ingredient", ["ingredient_id PK", "name"]), ("RecipeIngredient", ["recipe_id PK FK", "ingredient_id PK FK", "quantity", "unit"])], [("RecipeIngredient.recipe_id", "Recipe.recipe_id"), ("RecipeIngredient.ingredient_id", "Ingredient.ingredient_id")])) ,
]

CHIPS = [
    ("A one-bit full adder with the two XOR stages visible", _chip("Full adder", [("a", "A"), ("b", "B"), ("c", "Cin"), ("x1", "XOR"), ("x2", "XOR"), ("g1", "AND"), ("g2", "AND"), ("o", "OR"), ("s", "Sum"), ("co", "Cout")], [("a", "x1", ""), ("b", "x1", ""), ("x1", "x2", "P"), ("c", "x2", ""), ("a", "g1", ""), ("b", "g1", ""), ("x1", "g2", "P"), ("c", "g2", ""), ("g1", "o", ""), ("g2", "o", ""), ("x2", "s", ""), ("o", "co", "")], ["Sum = A XOR B XOR Cin", "Cout = (A AND B) OR (Cin AND (A XOR B))"])),
    ("A two-input multiplexer with a separate select line", _chip("2:1 multiplexer", [("d0", "D0"), ("d1", "D1"), ("sel", "S"), ("mux", "MUX"), ("y", "Y")], [("d0", "mux", "input 0"), ("d1", "mux", "input 1"), ("sel", "mux", "select"), ("mux", "y", "")], ["S=0 selects D0; S=1 selects D1", "Y = (NOT S AND D0) OR (S AND D1)"])),
    ("An active-high two-to-four decoder with a truth table", _chip("2:4 decoder", [("a", "A1 A0"), ("dec", "Decoder"), ("y0", "Y0"), ("y1", "Y1"), ("y2", "Y2"), ("y3", "Y3")], [("a", "dec", "2-bit input"), ("dec", "y0", "00"), ("dec", "y1", "01"), ("dec", "y2", "10"), ("dec", "y3", "11")], ["Exactly one output is high for each input"], truth_table=[dict(A1=0,A0=0,Y=[1,0,0,0]),dict(A1=0,A0=1,Y=[0,1,0,0]),dict(A1=1,A0=0,Y=[0,0,1,0]),dict(A1=1,A0=1,Y=[0,0,0,1])])),
    ("An enabled register implemented by a mux and feedback", _chip("Register with enable", [("d", "D[7:0]"), ("en", "Enable"), ("mux", "2:1 MUX"), ("reg", "8-bit register"), ("clk", "Clock"), ("q", "Q[7:0]")], [("d", "mux", "input 1"), ("q", "mux", "input 0"), ("en", "mux", "select"), ("mux", "reg", "next D"), ("clk", "reg", "rising edge"), ("reg", "q", "")], ["At a rising clock edge, Q takes D when Enable=1, otherwise Q is retained"])),
    ("Five CPU pipeline stages with their boundary registers", _chip("Five-stage pipeline", [("if", "IF: fetch"), ("r1", "IF/ID register"), ("id", "ID: decode"), ("r2", "ID/EX register"), ("ex", "EX: execute"), ("r3", "EX/MEM register"), ("mem", "MEM: memory"), ("r4", "MEM/WB register"), ("wb", "WB: write back")], [("if", "r1", ""), ("r1", "id", ""), ("id", "r2", ""), ("r2", "ex", ""), ("ex", "r3", ""), ("r3", "mem", ""), ("mem", "r4", ""), ("r4", "wb", "")], ["Show stage boundaries distinctly from combinational work", "This overview does not depict hazard handling"])),
    ("A direct-mapped cache address split and parallel tag/data access", _chip("Direct-mapped cache", [("addr", "16-bit address"), ("tag", "Tag: 8 bits"), ("idx", "Index: 4 bits"), ("off", "Offset: 4 bits"), ("tags", "16 tag entries + valid bits"), ("data", "16 lines, 16 bytes each"), ("cmp", "Tag compare AND valid"), ("mux", "Byte select"), ("out", "Data + hit")], [("addr", "tag", "bits 15:8"), ("addr", "idx", "bits 7:4"), ("addr", "off", "bits 3:0"), ("idx", "tags", "row"), ("idx", "data", "row"), ("tag", "cmp", "requested tag"), ("tags", "cmp", "stored tag + valid"), ("data", "mux", "line"), ("off", "mux", "byte index"), ("mux", "out", "byte"), ("cmp", "out", "hit")], ["Data capacity is 16 x 16 = 256 bytes"])),
    ("A four-entry synchronous FIFO with count-based flags", _chip("Depth-4 FIFO", [("in", "Data in"), ("mem", "4-entry buffer"), ("out", "Data out"), ("wp", "Write pointer mod 4"), ("rp", "Read pointer mod 4"), ("count", "Count: 0..4"), ("flags", "Empty / Full")], [("in", "mem", "accepted write"), ("wp", "mem", "write address"), ("rp", "mem", "read address"), ("mem", "out", "accepted read"), ("wp", "count", "write accepted"), ("rp", "count", "read accepted"), ("count", "flags", "count")], ["Empty iff count=0; Full iff count=4", "count_next = count + write_accepted - read_accepted", "Each pointer advances only for its accepted operation"])),
    ("A multiply-accumulate datapath with an accumulator feedback loop", _chip("Multiply-accumulate", [("a", "A"), ("b", "B"), ("mul", "Multiply"), ("add", "Add"), ("reg", "Accumulator register"), ("out", "Accumulator output")], [("a", "mul", ""), ("b", "mul", ""), ("mul", "add", "product"), ("reg", "add", "previous sum"), ("add", "reg", "next sum"), ("reg", "out", "")], ["acc_next = acc + A*B at the active clock edge", "Assume sufficient width; omit overflow behavior"])),
    ("An eight-bit ALU with a four-way operation selector", _chip("8-bit ALU", [("a", "A[7:0]"), ("b", "B[7:0]"), ("add", "A+B"), ("sub", "A-B"), ("and", "A AND B"), ("or", "A OR B"), ("mux", "4:1 selector"), ("op", "Opcode[1:0]"), ("y", "Y[7:0]")], [("a", "add", ""), ("b", "add", ""), ("a", "sub", ""), ("b", "sub", ""), ("a", "and", ""), ("b", "and", ""), ("a", "or", ""), ("b", "or", ""), ("add", "mux", "00"), ("sub", "mux", "01"), ("and", "mux", "10"), ("or", "mux", "11"), ("op", "mux", "select"), ("mux", "y", "")], ["Show the operation legend", "Arithmetic output is the low eight bits"])),
    ("A four-by-four memory array with wordlines and bitlines", _chip("4 x 4 memory array", [("addr", "Row address[1:0]"), ("dec", "2:4 row decoder"), ("array", "4 rows x 4 columns of cells"), ("sense", "4 sense amplifiers"), ("data", "Data[3:0]")], [("addr", "dec", ""), ("dec", "array", "four wordlines"), ("array", "sense", "four bitline pairs"), ("sense", "data", "read data")], ["Draw four horizontal wordlines crossing four vertical bitline columns", "This is an architectural schematic, not a transistor-level cell"])),
    ("A two-flop synchronizer with a common destination clock", _chip("Two-flop synchronizer", [("async", "Asynchronous input"), ("ff1", "D flip-flop 1"), ("ff2", "D flip-flop 2"), ("clk", "Destination clock"), ("out", "Synchronized output")], [("async", "ff1", "D"), ("ff1", "ff2", "Q to D"), ("ff2", "out", "Q"), ("clk", "ff1", "clock"), ("clk", "ff2", "clock")], ["The first stage may become metastable", "Two stages reduce propagation risk; they do not guarantee its elimination"])),
    ("A balanced clock distribution tree feeding four registers", _chip("Clock tree", [("clk", "Clock source"), ("b0", "Root buffer"), ("b1", "Branch buffer A"), ("b2", "Branch buffer B"), ("r1", "Register 1"), ("r2", "Register 2"), ("r3", "Register 3"), ("r4", "Register 4")], [("clk", "b0", ""), ("b0", "b1", ""), ("b0", "b2", ""), ("b1", "r1", ""), ("b1", "r2", ""), ("b2", "r3", ""), ("b2", "r4", "")], ["Show equal logical buffer depth to each register", "Do not claim physical skew has been measured"])),
    ("A UART receive datapath with sample control and an output FIFO", _chip("UART receiver", [("rx", "RX serial input"), ("sample", "Bit sampler"), ("ctrl", "Receive controller"), ("shift", "8-bit shift register"), ("fifo", "Receive FIFO"), ("out", "Byte output")], [("rx", "sample", "serial level"), ("rx", "ctrl", "serial level for start detection"), ("ctrl", "sample", "sample enable"), ("sample", "ctrl", "sampled level for framing"), ("sample", "shift", "sampled bit"), ("ctrl", "shift", "shift enable"), ("shift", "fifo", "complete byte"), ("ctrl", "fifo", "byte valid"), ("fifo", "out", "")], ["Controller identifies start, eight data bits, and stop bit", "Keep control signals distinct from byte data"])),
    ("A two-by-two systolic multiply-accumulate array", _chip("2 x 2 systolic array", [("a0", "A row 0"), ("a1", "A row 1"), ("b0", "B column 0"), ("b1", "B column 1"), ("p00", "PE 0,0"), ("p01", "PE 0,1"), ("p10", "PE 1,0"), ("p11", "PE 1,1")], [("a0", "p00", "A rightward"), ("p00", "p01", "A rightward"), ("a1", "p10", "A rightward"), ("p10", "p11", "A rightward"), ("b0", "p00", "B downward"), ("p00", "p10", "B downward"), ("b1", "p01", "B downward"), ("p01", "p11", "B downward")], ["Place PEs in a two-by-two grid", "Each PE accumulates products into its local C[i,j]"])),
    ("A register file with two read ports and one write port", _chip("2-read 1-write register file", [("ra", "Read address A"), ("rb", "Read address B"), ("wa", "Write address"), ("wd", "Write data"), ("we", "Write enable"), ("rf", "Register file"), ("da", "Read data A"), ("db", "Read data B")], [("ra", "rf", "read port A"), ("rb", "rf", "read port B"), ("wa", "rf", "write port"), ("wd", "rf", "write port"), ("we", "rf", "control"), ("rf", "da", ""), ("rf", "db", "")], ["Draw two distinct read outputs and one write-data input"])),
    ("A rotating-priority arbiter for four requesters", _chip("Round-robin arbiter", [("req", "Request[3:0]"), ("ptr", "Priority pointer"), ("arb", "Priority selection"), ("grant", "Grant[3:0]"), ("next", "Pointer update")], [("req", "arb", "pending requests"), ("ptr", "arb", "first priority"), ("arb", "grant", "one-hot or zero"), ("grant", "next", "accepted grant"), ("next", "ptr", "next requester after winner")], ["At most one grant bit is high", "Advance priority only when a grant is accepted"])),
]
HELDOUT_CHIPS = [
    ("A three-bit binary-to-Gray converter with the full conversion table", _chip("Binary to Gray", [("b", "Binary B[2:0]"), ("shift", "Logical right shift by 1"), ("xor", "Bitwise XOR"), ("g", "Gray G[2:0]")], [("b", "shift", ""), ("b", "xor", "B"), ("shift", "xor", "B >> 1"), ("xor", "g", "")], ["G = B XOR (B >> 1)"], truth_table=[dict(binary=f"{i:03b}",gray=f"{i^(i>>1):03b}") for i in range(8)])),
    ("Carry generation for a four-bit lookahead adder", _chip("Carry lookahead", [("a", "A[3:0]"), ("b", "B[3:0]"), ("pg", "Propagate / generate"), ("cin", "C0"), ("cla", "Carry lookahead"), ("sum", "Sum XOR gates"), ("out", "S[3:0], C4")], [("a", "pg", ""), ("b", "pg", ""), ("pg", "cla", "P, G"), ("cin", "cla", ""), ("pg", "sum", "P"), ("cla", "sum", "C0..C3"), ("sum", "out", "S"), ("cla", "out", "C4")], ["Pi = Ai XOR Bi", "Gi = Ai AND Bi", "C(i+1) = Gi OR (Pi AND Ci)", "Si = Pi XOR Ci", "C2 = G1 OR P1*G0 OR P1*P0*C0"])),
    ("A four-bank interleaved memory read path", _chip("Four-bank memory", [("a", "Word address"), ("split", "Address split"), ("b0", "Bank 0"), ("b1", "Bank 1"), ("b2", "Bank 2"), ("b3", "Bank 3"), ("sel", "Read selector"), ("out", "Read data")], [("a", "split", ""), ("split", "b0", "row address"), ("split", "b1", "row address"), ("split", "b2", "row address"), ("split", "b3", "row address"), ("b0", "sel", ""), ("b1", "sel", ""), ("b2", "sel", ""), ("b3", "sel", ""), ("split", "sel", "low 2 bits: bank"), ("sel", "out", "")], ["Bank = word_address mod 4", "Row = floor(word_address / 4)", "This is word-addressed, not byte-addressed"])),
]

MATHEMATICS = [
    ("A parabola and its tangent at x equals one", _math("Tangent to y=x^2", ["y=x^2", "tangent at (1,1): y=2x-1"], ["Draw Cartesian axes from x=-1 to 3 and y=-2 to 6", "Mark (1,1) and show the tangent touching the parabola there"], plotted_points=[[-1,1],[0,0],[1,1],[2,4]])),
    ("A right triangle explaining sine and cosine on the unit circle", _math("Unit-circle coordinates", ["x=cos(theta)", "y=sin(theta)", "theta=30 degrees"], ["Draw the unit circle centered at the origin", "Mark P=(sqrt(3)/2, 1/2)", "Drop a perpendicular from P to the x-axis and label horizontal cos(theta), vertical sin(theta)"])),
    ("The area under y equals x from zero to two", _math("Area under a line", ["y=x", "integral from 0 to 2 of x dx = 2"], ["Shade the triangular area bounded by y=x, x=2, and y=0", "Mark the triangle vertices (0,0), (2,0), and (2,2)"])),
    ("A geometric series shown as diminishing unit-square strips", _math("Geometric series", ["1/2 + 1/4 + 1/8 + ... = 1"], ["Partition one square into adjacent nonoverlapping regions of area 1/2, 1/4, 1/8, and a remaining 1/8", "Label the remainder as the sum of later terms"])),
    ("Vector addition by the head-to-tail rule", _math("Vector addition", ["u=(3,1)", "v=(-1,2)", "u+v=(2,3)"], ["Show u from (0,0) to (3,1)", "Show translated v from (3,1) to (2,3)", "Show the resultant from (0,0) to (2,3)"])),
    ("Orthogonal projection of a vector onto the horizontal axis", _math("Orthogonal projection", ["v=(3,2)", "projection onto x-axis = (3,0)"], ["Draw v and its projection from the origin", "Draw a dashed perpendicular from (3,2) to (3,0) and a right-angle mark"])),
    ("A ninety-degree rotation matrix acting on a vector", _math("Rotation by 90 degrees", ["R=[[0,-1],[1,0]]", "R(2,1)=(-1,2)"], ["Draw both vectors on the same axes", "Show the counterclockwise quarter-turn arc from (2,1) to (-1,2)"])),
    ("A derivative as the limiting slope of a secant", _math("Secant and tangent", ["f(x)=x^2", "secant through x=1 and x=2 has slope 3", "f'(1)=2"], ["Mark P=(1,1), Q=(2,4)", "Draw the secant through P and Q", "Draw the tangent y=2x-1 at P with distinct line styling"])),
    ("Two normal density curves with the same center and different spread", _math("Normal distributions", ["mu=0", "sigma=1 and sigma=2", "density = exp(-x^2/(2*sigma^2))/(sigma*sqrt(2*pi))"], ["Use common axes x from -6 to 6 and density from 0 to 0.45", "The sigma=1 curve is taller and narrower", "Label both curves and the mean at zero"])),
    ("A sample mean represented as a balancing point", _math("Arithmetic mean", ["values: 1, 2, 3, 6", "mean=(1+2+3+6)/4=3"], ["Place four equal-weight dots on a number line at the supplied values", "Mark their mean at 3 with a balancing fulcrum", "Do not confuse the mean marker with an extra observation"])),
    ("A quadratic loss landscape with three gradient-descent steps", _math("Gradient descent", ["f(x)=x^2", "learning rate=0.25", "x_next=x-0.25*(2x)"], ["Plot the parabola and mark iterates x=4, 2, 1, 0.5", "Their y-values are 16, 4, 1, 0.25", "Draw update arrows toward zero"])),
    ("Complex multiplication by i as a quarter turn", _math("Multiplication by i", ["z=2+i", "iz=-1+2i"], ["Label the horizontal axis Real and vertical axis Imaginary", "Plot z at (2,1) and iz at (-1,2)", "Show a counterclockwise 90-degree arc"])),
    ("A probability tree for two independent coin flips", _math("Two coin flips", ["P(H)=P(T)=1/2", "P(HH)=P(HT)=P(TH)=P(TT)=1/4"], ["Draw two levels of branching with H and T edges", "Label every branch 1/2 and each leaf 1/4", "Keep the four outcome labels HH, HT, TH, TT distinct"])),
    ("Bayes rule with explicitly sized diagnostic-test counts", _math("A diagnostic example", ["1000 people: 100 with condition, 900 without", "90 true positives, 10 false negatives, 90 false positives, 810 true negatives", "P(condition | positive)=90/(90+90)=1/2"], ["Show the four counts in a clearly labeled contingency table", "Highlight the two positive-test cells used in the posterior", "Treat this as a synthetic arithmetic example, not medical guidance"])),
    ("A two-dimensional linear transform turning a square into a parallelogram", _math("Shear transformation", ["T(x,y)=(x+y,y)"], ["Show the original unit square with vertices (0,0),(1,0),(1,1),(0,1)", "Show transformed vertices (0,0),(1,0),(2,1),(1,1)", "Match corresponding vertices with labels"])),
    ("A quadratic Bezier curve with its control polygon", _math("Quadratic Bezier curve", ["B(t)=(1-t)^2 P0 + 2(1-t)t P1 + t^2 P2", "P0=(0,0), P1=(2,3), P2=(4,0)"], ["Draw the dashed control polygon P0-P1-P2", "Draw the curve from P0 to P2", "Mark B(0.5)=(2,1.5), which is not the control point P1"])),
]
HELDOUT_MATHEMATICS = [
    ("Simpson's rule exact for a quadratic over two subintervals", _math("Simpson's rule", ["f(x)=x^2", "integral from 0 to 2 = (1/3)*(f(0)+4*f(1)+f(2)) = 8/3"], ["Plot points (0,0),(1,1),(2,4)", "Show the smooth quadratic above the interval [0,2]", "Label weights 1,4,1 and the resulting area 8/3"])),
    ("A directional derivative along a normalized diagonal", _math("Directional derivative", ["f(x,y)=x^2+y^2", "gradient f at (1,2)=(2,4)", "u=(1/sqrt(2),1/sqrt(2))", "D_u f=3*sqrt(2)"], ["Draw circular level sets around the origin", "At P=(1,2), draw and distinguish the gradient and unit-direction arrows", "Label the dot-product result without implying the arrows are parallel"])),
    ("Convolution of two short sequences with exact output values", _math("Discrete convolution", ["a=[1,2]", "b=[1,1,1]", "a*b=[1,3,3,2]"], ["Use three aligned stem plots for a, b, and the output", "Use zero-based indices", "Show one highlighted sum for output index 1: 1*1+2*1=3"])),
]

GEOMETRY = [
    ("A three-four-five right triangle with its altitude to the hypotenuse", _geometry("Right-triangle altitude", {"A":[0,0],"B":[4,0],"C":[0,3],"H":[1.44,1.92]}, ["Draw triangle ABC with right angle at A", "Label AB=4, AC=3, BC=5", "Draw AH perpendicular to BC and label AH=2.4"])),
    ("The perpendicular bisector of a horizontal segment", _geometry("Perpendicular bisector", {"A":[-3,0],"B":[3,0],"M":[0,0]}, ["Draw AB and the vertical line x=0 through midpoint M", "Mark equal lengths AM and MB", "Show two equal-radius compass arcs intersecting above and below AB"])),
    ("A circle and a tangent at its rightmost point", _geometry("Tangent and radius", {"O":[0,0],"T":[3,0]}, ["Draw a circle of radius 3 centered at O", "Draw the tangent line x=3 through T", "Mark the right angle between OT and the tangent"])),
    ("Two similar right triangles with a scale factor of two", _geometry("Similar triangles", {"A":[0,0],"B":[3,0],"C":[0,4],"D":[8,0],"E":[14,0],"F":[8,8]}, ["Draw triangles ABC and DEF separately", "Label their side lengths 3,4,5 and 6,8,10", "Mark corresponding angles and scale factor 2"])),
    ("The medians of a triangle meeting at its centroid", _geometry("Triangle centroid", {"A":[0,0],"B":[6,0],"C":[0,6],"D":[3,3],"E":[0,3],"F":[3,0],"G":[2,2]}, ["Draw the three medians AD, BE, CF meeting at G", "Mark D,E,F as side midpoints", "Label the 2:1 ratio AG:GD along one median"])),
    ("Squares on a right triangle's sides illustrate the Pythagorean theorem", _geometry("Pythagorean areas", {"A":[0,0],"B":[3,0],"C":[0,4]}, ["Draw the right triangle with legs 3 and 4 and hypotenuse 5", "Construct a square externally on each side", "Label areas 9,16,25 and the equation 9+16=25"])),
    ("A regular hexagon inscribed in a circle", _geometry("Inscribed hexagon", {f"V{i}":[round(3*math.cos(i*math.pi/3),6),round(3*math.sin(i*math.pi/3),6)] for i in range(6)}, ["Draw all six hexagon edges and the circumscribed circle of radius 3", "Draw radii to two adjacent vertices", "Label the central angle 60 degrees and one side length 3"])),
    ("An angle bisector producing two equal thirty-degree angles", _geometry("Angle bisector", {"O":[0,0],"A":[4,0],"B":[2,round(2*math.sqrt(3),6)],"D":[round(2*math.sqrt(3),6),2]}, ["Draw rays OA and OB with a 60-degree angle", "Draw ray OD bisecting it", "Label both smaller angles 30 degrees"])),
    ("A cylinder with an unwrapped lateral surface", _geometry("Cylinder net", {}, ["Draw a cylinder with radius 2 and height 5", "Beside it draw a rectangle of width 4*pi and height 5, plus two radius-2 circles", "Label lateral area 20*pi and total area 28*pi"])),
    ("A cube in isometric view with hidden edges dashed", _geometry("Cube structure", {}, ["Draw one cube with eight vertices and twelve edges", "Use dashed strokes only for the three edges hidden from the chosen corner viewpoint", "Label side length a and volume a^3"])),
    ("A parallelogram's area shown by moving a triangular end", _geometry("Parallelogram area", {"A":[0,0],"B":[6,0],"C":[8,3],"D":[2,3],"H":[2,0]}, ["Draw parallelogram ABCD", "Drop altitude DH and label base 6 and height 3", "Show the left triangular section translated to the right to make a rectangle", "Label area 18"])),
    ("A circular sector with a sixty-degree central angle", _geometry("Sector area", {"O":[0,0],"A":[6,0],"B":[3,round(3*math.sqrt(3),6)]}, ["Draw a radius-6 circle and highlight the 60-degree sector AOB", "Label arc length 2*pi and sector area 6*pi"])),
    ("A triangle's circumcenter found from two perpendicular bisectors", _geometry("Circumcenter", {"A":[0,0],"B":[4,0],"C":[0,4],"O":[2,2]}, ["Draw right triangle ABC", "Draw perpendicular bisectors x=2 and y=2 meeting at O", "Draw the circumcircle centered at O with radius sqrt(8)", "Show O lies at the midpoint of hypotenuse BC"])),
    ("A cone and a matching cylinder comparing volumes", _geometry("Cone and cylinder", {}, ["Draw a cone and cylinder with equal radius 3 and height 4", "Label cylinder volume 36*pi and cone volume 12*pi", "Make the one-third relationship explicit without implying equal surface areas"])),
    ("A reflection of an asymmetric polygon across a vertical line", _geometry("Reflection across y-axis", {"A":[1,1],"B":[4,1],"C":[3,3],"D":[1,2],"A'":[-1,1],"B'":[-4,1],"C'":[-3,3],"D'":[-1,2]}, ["Draw quadrilateral ABCD and its reflection with corresponding primed labels", "Use x=0 as a dashed mirror line", "Show equal perpendicular distances for A and its reflection"])),
    ("A regular tetrahedron unfolded into four equilateral triangles", _geometry("Tetrahedron net", {}, ["Draw a central equilateral triangle with one congruent triangle attached to each of its three sides", "Use dashed fold lines only on the three shared edges", "Include a separate small perspective tetrahedron and label four faces"])),
]
HELDOUT_GEOMETRY = [
    ("An ellipse defined by two foci and a constant distance sum", _geometry("Ellipse and foci", {"F1":[-3,0],"F2":[3,0],"P":[0,4]}, ["Draw ellipse x^2/25 + y^2/16 = 1", "Mark both foci and point P", "Connect P to both foci, label each distance 5, and label their sum 10"])),
    ("Orthographic front top and side views of a stepped solid", _geometry("Orthographic views", {}, ["The solid is a 4-by-3-by-1 base cuboid with a 2-by-3-by-2 upper cuboid aligned with its left edge", "Show a matching perspective sketch and front/top/right views", "Front view has total width 4 and left height 3, right height 1", "Top view is a 4-by-3 rectangle with a step boundary at x=2", "Right view is 3 wide by 3 high; mark the visible horizontal depth-step boundary at height 1 with a solid line"])),
    ("An incircle in a three-four-five triangle", _geometry("Triangle incircle", {"A":[0,0],"B":[4,0],"C":[0,3],"I":[1,1]}, ["Draw right triangle ABC and its incircle centered at I with radius 1", "Mark tangency to both coordinate-axis legs and the hypotenuse", "Draw radii from I to the tangent points and mark right angles"])),
]

# Scene briefs deliberately vary viewpoint, lighting, spatial relationships and
# visual density. They ask for illustrations, not a noun in a fixed icon shell.
ILLUSTRATION_SCENES = {
    "hogwarts": {
        "train": [
            "Draw Hogwarts across the Black Lake at dawn, with several distinct towers, a boathouse near the water, distant wooded hills, and broken reflections beneath a low veil of mist.",
            "Draw the Hogwarts library from between tall bookcases, looking toward a long reading table with open books, a rolling ladder, and high leaded windows casting angled light.",
            "Draw a Hogwarts greenhouse interior with hanging pots, broad leaves, tangled roots in terracotta containers, handwritten botanical labels, and a workbench by the glass wall.",
            "Draw the Great Hall prepared for a quiet breakfast: four long tables recede toward the staff table, floating candles hang above them, and the enchanted ceiling suggests a pale morning sky.",
            "Draw a Hogwarts stone courtyard after rain, with a fountain off-center, wet flagstones, cloister arches, climbing ivy, and two small robed students crossing the open space.",
            "Draw a spiral stair inside a Hogwarts tower, with worn stone steps, an arched window, a lantern on a bracket, and an owl visible on the sill above.",
            "Draw a potions classroom as a detailed interior: low stone vaults, copper cauldrons on worktables, glass bottles on shelves, and one open recipe notebook in the foreground.",
            "Draw the Hogwarts owlery with timber rafters, open arched windows, circular perches, several owls of different sizes, and scattered straw around a wooden feed bucket.",
            "Draw a Hogwarts corridor lined with moving portraits, using varied frame shapes and a deep perspective toward a sunlit archway; include a suit of armor beside one frame.",
            "Draw a lake-edge study picnic near Hogwarts: an open astronomy book, a wool cloak, a thermos and apples on a blanket, with the castle recognizable across the water.",
            "Draw an astronomy lesson on a Hogwarts tower roof, with two brass telescopes pointed at the night sky, a star chart on a small table, and clustered rooftops below.",
            "Draw a Gryffindor common-room corner with a large fireplace, mismatched armchairs, a patterned rug, a chessboard mid-game, and books stacked on the windowsill.",
            "Draw the entrance to the Hogwarts boathouse from water level, with weathered wooden doors, mooring rings in stone, two narrow boats, and steps climbing toward the school.",
            "Draw a Hogwarts herbology desk with pruning scissors, gloves, a potted magical plant curling around its support, a watering can, and a large window framing the grounds.",
            "Draw Hagrid's hut at the edge of the Hogwarts grounds, with a smoking chimney, a vegetable patch, a rough fence, and the dark tree line rising behind it.",
            "Draw the covered bridge at Hogwarts in a windblown afternoon, emphasizing the timber rhythm, the steep valley below, a few loose leaves, and a distant tower beyond the far opening.",
        ],
        "heldout": [
            "Draw the Hogwarts kitchens from a low doorway, with gleaming copper pans, broad preparation tables, sacks of flour, a bread oven, and a narrow shaft of light falling across the floor.",
            "Draw the Hogwarts Quidditch pitch during early-morning maintenance, with three tall goal hoops at either end, a groundskeeper guiding a line-marking cart, broom racks, and empty tiered stands.",
            "Draw a quiet Ravenclaw study alcove high in Hogwarts, with a round window, a celestial globe, curved bookshelves, a writing desk, and distant mountains visible beyond the glass.",
        ],
    },
    "books": {
        "train": [
            "Draw a bookbinder's workbench with an unfinished clothbound volume, a sewing frame, linen thread, awls, folded signatures, and a brass ruler arranged as a working scene.",
            "Draw a secondhand bookshop aisle with bowed shelves, uneven book spines, a narrow ladder, a framed map, and a sleeping cat partly hidden on a lower shelf.",
            "Draw an open field notebook on a woodland stump, showing botanical sketches on its pages, with a pencil, a pressed fern and a folded map beside it.",
            "Draw a reader's armchair beside a tall window, with a blanket over one arm, an open hardback on the seat, a low stack of books, and a cup on a small side table.",
            "Draw a library return desk with a date stamp, a pile of returned books, a wooden sorting trolley, and rows of shelves receding into the background.",
            "Draw a bookcase being reorganized, with several volumes standing, others stacked horizontally, loose bookmarks, a ceramic bird, and a few empty spaces revealing the shelf backs.",
            "Draw an antique atlas open across a large desk, with carefully suggested coastlines, a magnifying glass on one corner, brass dividers, and a globe behind it.",
            "Draw a rainy-day reading scene from above: an open novel, round glasses, a knitted sleeve, a saucer, and a raindrop-speckled window edge in the composition.",
            "Draw a small mobile library cart parked under a tree, with two open shelves, a hand-painted BOOKS sign, an umbrella, and a stool beside the wheels.",
            "Draw a book-printing workshop with a small letterpress, trays of type, drying pages suspended on a line, and an apron draped over a nearby chair.",
            "Draw a manuscript editing desk with overlapping pages, visible proofreading marks, an ink bottle, a fountain pen, and one reference book held open by a paperweight.",
            "Draw a library mezzanine seen from below, emphasizing the curve of its railing, bookshelves behind it, a hanging light, and a staircase entering from the side.",
            "Draw a stack of well-used travel journals with different bindings and bent corners, a train ticket between pages, a compass, and a pen resting diagonally across the top.",
            "Draw a neighborhood lending shelf built into a garden wall, with a glazed door standing open, varied books inside, vines around the woodwork, and fallen petals below.",
            "Draw a detailed open pop-up book whose paper construction forms a miniature seaside town, with folded roofs, a lighthouse, tiny stairs, and clearly visible paper tabs.",
            "Draw a book restoration scene with a torn map supported on tissue paper, delicate brushes, small weights, cotton gloves, and a lamp illuminating the repair area.",
        ],
        "heldout": [
            "Draw a floating library aboard a narrow canal boat, with bookshelves following the cabin walls, a reading bench beneath a hatch, mooring ropes, and rippling canal light on the ceiling.",
            "Draw a monastery scriptorium with three writing desks, parchment sheets, quills, small ink horns, vaulted stonework, and strong daylight from tall narrow windows.",
            "Draw an outdoor night book fair with folding tables, canvas canopies, hanging bulbs, browsing readers, and the glowing window of a bookshop behind the stalls.",
        ],
    },
    "cafes": {
        "train": [
            "Draw a neighborhood cafe corner table beside a rainy window, with a cappuccino, an open notebook, a glass of water, bentwood chairs, and pedestrians blurred beyond the glass.",
            "Draw an espresso bar from the customer's side, showing the machine's group heads, a grinder, stacked cups, a folded towel, pastry jars, and the barista's working hands.",
            "Draw a cafe terrace on a sloping street, with three round tables, patterned paving, a striped awning, planters, and buildings stepping down toward a distant square.",
            "Draw a pour-over coffee station with a gooseneck kettle, dripper, glass server, a scale displaying 250, a folded filter, and beans in an open jar.",
            "Draw a bakery cafe early in the morning, with trays of croissants, a flour-dusted counter, chairs still resting on tables, and light entering through the front door.",
            "Draw a long communal cafe table with several distinct workspaces: a laptop, sketchbook, paperback, headphones, water carafes, and individual cups without cluttering every surface.",
            "Draw a cafe courtyard beneath a climbing vine, with weathered brick walls, a small stone basin, mismatched chairs, and one server carrying a tray through the doorway.",
            "Draw a coffee roasting workshop with a compact drum roaster, sacks of beans, a cooling tray, sample cups, and notes pinned to a beam.",
            "Draw a cafe reading nook built into a bay window, with curved cushions, a low table, two cups, a potted fern, and books tucked beneath the seat.",
            "Draw a Japanese kissaten-style counter with siphon coffee apparatus, polished wood, individual stools, small cups, and a carefully organized shelf of glassware.",
            "Draw a cafe menu board and the counter beneath it, with legible headings COFFEE and TEA, a pastry stand, a tip jar, and an open till drawer.",
            "Draw a riverside cafe deck in late afternoon, with a wooden railing, loose canvas umbrellas, glasses casting long shadows, and small boats on the water below.",
            "Draw a close but spacious still life of a sliced citrus cake, a fork, a cup of black coffee, a folded linen napkin, and an irregular ceramic plate.",
            "Draw a small cafe inside an old train station, retaining the high clock, iron columns, tiled floor, and travel trunks beside a table.",
            "Draw a barista cleaning up after closing, with chairs aligned, one lamp still on, a bucket beside the espresso machine, and the street visible through a dark window.",
            "Draw a garden tea cafe with a pot of loose-leaf tea, a strainer, a plate of biscuits, an embroidered tablecloth, and a greenhouse wall behind the table.",
        ],
        "heldout": [
            "Draw a cafe in a converted observatory, with a circular room, exposed telescope mounting hardware, a curved coffee counter, and sunlight from the open dome above.",
            "Draw a snowy mountain cafe interior with ski gloves drying by a stove, mugs on a wooden bench, a steaming soup bowl, and a broad window facing the slopes.",
            "Draw a canal-side floating espresso kiosk, with a barista through an open hatch, cups on a narrow ledge, rope fenders, and bicycles leaning on the quay.",
        ],
    },
    "animals": {
        "train": [
            "Draw a red fox stepping over a fallen branch in a fern-filled woodland, with attentive ears, a long tail balancing the movement, and varied leaf shapes framing the path.",
            "Draw a barn owl landing on a fence post, with wings partly spread, layered flight feathers, reaching talons, and open farmland fading behind it.",
            "Draw two otters beside a stream, one perched on a wet rock and the other half-submerged, with ripples, rounded stones, reeds, and clear differences in their poses.",
            "Draw a curled sleeping cat on a rumpled linen chair, showing the weight of its body in the cushion, the curve of its tail, and gentle light from the side.",
            "Draw a heron standing in shallow water, with its long neck bent toward a fish, a reflection broken by ripples, and reed stems behind its legs.",
            "Draw a squirrel hanging head-down on a tree trunk while holding a nut, with textured bark, a curling tail, and autumn leaves caught in a branch fork.",
            "Draw a horse drinking from a stone trough in a paddock, emphasizing the neck angle, the reflection beneath its muzzle, a rough gate, and distant pasture.",
            "Draw a hedgehog moving through fallen leaves under a garden hedge, with its face clearly visible, individual clusters of spines, mushrooms, and a narrow strip of open ground.",
            "Draw three swallows banking above a tiled roof, each in a different wing position, with a chimney, wisps of cloud, and enough open sky to express their movement.",
            "Draw a rabbit alert in a vegetable garden, with one ear turned sideways, carrot leaves nearby, soil clumps, and a low wooden bed border behind it.",
            "Draw a tortoise crossing a stone garden path, with a believable domed shell pattern, sturdy legs, a slightly extended neck, and weeds growing between the stones.",
            "Draw a kingfisher perched above a stream on a bare angled branch, with its strong beak, compact posture, a single dangling leaf, and water visible below.",
            "Draw a dog waiting beside a cafe door, with a loose leash attached to a railing, a water bowl, folded ears, and paws resting unevenly on the pavement.",
            "Draw a family of ducks navigating between water lilies, with the adult leading, four ducklings in varied positions, round floating leaves, and small wakes.",
            "Draw a mountain goat standing on a narrow rocky ledge, showing sure-footed hooves, curved horns, coarse fur, and layered mountain slopes in the distance.",
            "Draw a moth resting on a weathered window frame at dusk, with carefully observed wing markings, fine antennae, peeling paint, and a few raindrops on the glass.",
        ],
        "heldout": [
            "Draw a beaver dragging a leafy branch toward a half-built lodge, with the branch bending under its grip, muddy banks, cut stumps, and a widening wake behind it.",
            "Draw a pair of cranes performing a courtship dance in a marsh, one leaping with spread wings while the other bows, with reeds and distant water kept secondary.",
            "Draw a snow leopard descending a rocky slope, with a low balanced posture, a thick curling tail, patterned fur, and broken snow patches between the stones.",
        ],
    },
    "flowers": {
        "train": [
            "Draw a botanical study of an iris stem with one open flower, one unopened bud, long blade-shaped leaves, and a separate enlarged detail of the petal structure.",
            "Draw a loose bouquet of peonies in a clear glass jar, with differently opened blossoms, bent stems visible through the water, fallen petals, and soft crosshatched shadows.",
            "Draw a climbing rose over an old garden gate, with open blooms, hips, thorns, compound leaves, weathered hinges, and a path visible beyond the lattice.",
            "Draw sunflowers in a field seen from within the row, with one large foreground flower, seed-head texture, broad leaves, and smaller heads turning at varied angles.",
            "Draw a branch of magnolia with three blossoms at different stages, emphasizing the thick petals, smooth branch joints, several buds, and generous open paper around it.",
            "Draw a pot of lavender on a windowsill, with many slender flowering stems, some leaning outward, a rough clay pot, and a view of garden shapes beyond the glass.",
            "Draw a woodland floor dotted with bluebells, with arching flower stems, narrow leaves, exposed roots, and shafts of light between tree trunks.",
            "Draw a detailed dahlia bloom with layered petals, a side-view bud, serrated leaves, and a sturdy stem, keeping the petal rhythm organic rather than perfectly mechanical.",
            "Draw a small water garden with a flowering lotus, a closed bud, broad leaves at different heights, a seedpod, and reflections interrupted by ripples.",
            "Draw a pressed-flower arrangement on an open herbarium sheet, with a daisy, fern frond, grass seed head, paper mounting strips, and short readable specimen labels.",
            "Draw a wildflower meadow edge with poppies, daisies and grasses, using varied stem heights, a narrow footpath, and a distant hedgerow to give the scene depth.",
            "Draw an orchid on a gardener's bench, with aerial roots curling outside its pot, several delicate blossoms, a misting bottle, and pruning tools nearby.",
            "Draw a tulip bed after rain, with broad cup-shaped flowers, folded leaves, droplets along petals, and patches of dark soil between the stems.",
            "Draw a flowering cherry branch across the foreground of a quiet garden pond, with irregular clusters of blossom, a few falling petals, and a curved stone bridge behind it.",
            "Draw a cluster of foxgloves beside a rough stone wall, with their tall bells, broad basal leaves, moss in the joints, and one bee approaching a flower.",
            "Draw a florist's worktable with cut stems, paper wrapping, a spool of ribbon, a partly assembled bouquet, shears, and a bucket holding spare branches.",
        ],
        "heldout": [
            "Draw a passionflower vine on a trellis, with its distinctive radial filaments, curling tendrils, lobed leaves, one bud, and a ripe fruit on the same branch.",
            "Draw a night-blooming cactus in a conservatory, with one large pale flower, ribbed stems, a gritty pot surface, and the geometric window structure behind it.",
            "Draw a hillside of alpine gentians between rocks, with low clustered flowers, narrow leaves, patches of moss, and a distant mountain saddle beneath drifting cloud.",
        ],
    },
    "desk_setups": {
        "train": [
            "Draw a programmer's wooden desk with a wide monitor showing a readable flowchart, a mechanical keyboard, a trackball, notebooks, a desk lamp, and cable routing visible beneath the edge.",
            "Draw an architect's drafting desk with rolled plans, a parallel ruler, scale models, tracing paper, a pencil cup, and a tall window providing side light.",
            "Draw an electronics workbench with a breadboard circuit, a multimeter, a soldering stand, organized component drawers, test leads, and a magnifying lamp.",
            "Draw a writer's desk with a typewriter, a partly typed page, handwritten drafts, an ink bottle, a teacup, and books braced between simple wooden bookends.",
            "Draw a researcher working through a paper at a desk, with an open laptop, annotated printouts, a graph on a pinboard, a mug, and a window plant.",
            "Draw a compact desk beneath a sloped attic ceiling, with a monitor, a task light, shelves fitted into the roof angle, a stool, and a large roof window.",
            "Draw an artist's desk seen obliquely from above, with a sketchbook, dip pens, several ink bottles, a brush rest, loose studies, and a pot of worn pencils.",
            "Draw a dual-monitor workstation with one screen showing a reward curve and the other a terminal, an ergonomic chair, speakers, a notebook, and thoughtfully arranged empty working space.",
            "Draw a desk by a balcony door, with an open laptop, a ceramic coffee dripper, a leafy plant, linen curtains, and an outdoor view that remains secondary to the workspace.",
            "Draw a chip designer's desk with a large block diagram on the screen, a notebook of timing sketches, a circuit board, fine tweezers, and a cup beside a keyboard.",
            "Draw a mathematician's study table with a geometric construction in an open notebook, a compass, ruler, chalk fragments, and a small blackboard behind it.",
            "Draw a shared studio desk divided between coding and illustration, with a laptop, graphics tablet, stacked art books, headphones on a hook, and a low shelf above.",
            "Draw a standing desk with a laptop riser, an external keyboard, a stool tucked underneath, a plant, a water bottle, and the lift mechanism visible at the legs.",
            "Draw a late-night debugging scene with one lit monitor, notes taped to its edge, a half-finished drink, a blanket over the chair, and a dark room beyond the desk.",
            "Draw a tidy laboratory data desk with a monitor showing three clearly separated plots, a lab notebook, a sample rack, a timer, and gloves resting beside the keyboard.",
            "Draw a travel work setup on a train table, with a laptop, a folded map, a notebook held by a clip, earbuds, and landscape passing beyond the window.",
        ],
        "heldout": [
            "Draw a desk built into a sailboat cabin, with chart drawers, a navigation display, a gimbaled lamp, a notebook strapped down, and a porthole looking over the water.",
            "Draw a conservation scientist's desk with a microscope, pigment sample cards, a color chart expressed through labeled ink swatches, a reference painting photograph, and fine brushes.",
            "Draw a field ecologist's temporary desk under a canvas shelter, with a rugged tablet, specimen boxes, a weather log, binoculars, and rain dripping beyond the awning.",
        ],
    },
    "landscapes": {
        "train": [
            "Draw a hillside village above terraced fields, with winding footpaths, clustered tiled roofs, a church tower, stone retaining walls, and mist softening the distant ridge.",
            "Draw a rocky coastal inlet with a small lighthouse, foaming water between dark rocks, seabirds overhead, and a narrow path curling along the cliff.",
            "Draw a forest stream passing under a fallen log, with exposed roots, mossy stones, fern banks, and alternating patches of shade and reflected sky.",
            "Draw an old stone bridge over a quiet canal, with a moored rowboat, worn steps to the water, ivy along the parapet, and houses reflected beneath the arch.",
            "Draw a mountain valley with a winding river, scattered farm buildings, layered ridges, a foreground fence, and clouds caught on the highest peaks.",
            "Draw a city rooftop garden with raised planters, a water tank, a small greenhouse, benches, and a skyline of varied building heights beyond the railing.",
            "Draw a desert observatory beneath a broad night sky, with a low dome, rocky terrain, a service road, and carefully spaced stars rather than uniform dot texture.",
            "Draw a marsh boardwalk leading toward an observation hide, with reeds bending in wind, channels of water, distant birds, and weathered timber railings.",
            "Draw a harbor at low tide, with fishing boats resting at different angles, ropes, exposed mud channels, a stone quay, and sheds along the waterfront.",
            "Draw a snow-covered orchard with bare branching trees, a small shed, a gate left ajar, animal tracks, and an uneven horizon of hedges.",
            "Draw a terraced tea garden on a steep slope, with curved rows following the land, a narrow stair path, workers carrying baskets, and a roofed shelter at the top.",
            "Draw an abandoned railway cutting reclaimed by plants, with rusting rails, a stone tunnel entrance, ferns between sleepers, and a shaft of daylight along the tracks.",
            "Draw a meadow under a changing sky, with a low stone wall, grazing sheep, a leaning tree, and cloud shadows moving across the distant hills.",
            "Draw a lakeside cabin with a short wooden jetty, stacked firewood, a canoe, pine trees, and still water reflecting the roofline.",
            "Draw a greenhouse garden behind a brick house, with brick paths, cold frames, climbing beans, a compost corner, and a rain barrel beneath a gutter.",
            "Draw a narrow old-town street with steps, projecting balconies, flowerpots, a bicycle, and a framed view of a distant clock tower.",
        ],
        "heldout": [
            "Draw a volcanic crater lake seen from a rocky rim, with a small island, layered cliffs, sparse windswept vegetation, and a winding trail disappearing down the slope.",
            "Draw an elevated urban railway crossing a market street, with steel supports, stalls under the viaduct, a passing train, and pedestrians at varied depths.",
            "Draw a salt marsh at high tide with submerged grass, a line of old wooden posts, a distant causeway, and reflected cloud shapes broken by the current.",
        ],
    },
    "scientific_objects": {
        "train": [
            "Draw an antique brass microscope on a wooden laboratory table, with its focusing knobs, a glass slide, lens cases, a notebook, and light reflected in the curved metal.",
            "Draw a mechanical orrery with several differently sized planetary spheres, slender support arms, visible gears, a circular base, and one loose adjustment key.",
            "Draw a weather station on a garden pole, showing an anemometer, wind vane, rain gauge, and sheltered thermometer, with a recording notebook on a bench below.",
            "Draw a dissected mechanical pocket watch as an exploded arrangement, with the case, dial, hands, movement, gears and balance wheel clearly separated in a plausible order.",
            "Draw a telescope on a stable tripod beside an open star atlas, with an eyepiece case, focusing controls, a red-light torch suggested through labeling, and a low horizon beyond.",
            "Draw a laboratory balance weighing a mineral sample, with a set of brass masses, a specimen tray, a magnifying lens, and a cabinet of labeled drawers in the background.",
            "Draw a detailed section of a flowering plant for a biology notebook, showing roots, stem, leaves, flower and seedpod as connected structures with readable labels.",
            "Draw a hand-cranked electrical generator demonstration with a rotor, coil, crank, connecting wires and a small lamp, emphasizing their mechanical arrangement rather than decorative sparks.",
            "Draw a geology field kit on a rock ledge, with a hammer, hand lens, specimen bags, a compass, a notebook showing strata, and several distinct rock samples.",
            "Draw a compact optical bench with a light source, a convex lens, a screen and adjustable holders aligned along a rail; show a few labeled principal light rays.",
            "Draw a cross-section of a seed germinating in soil, with the root turning downward, the shoot rising, cotyledons opening, soil layers, and clear biological labels.",
            "Draw a pendulum experiment on a tabletop support, with a hanging bob, a measured string, a protractor behind the pivot, a stopwatch, and two lightly indicated swing positions.",
            "Draw a collection of geometric solids on a mathematician's shelf: a sphere, cone, cube, cylinder and tetrahedron, with a ruler and a folded construction sheet beside them.",
            "Draw a small wind tunnel demonstration with a transparent test section, an airfoil model, a fan housing, flow-straightening mesh, and several smooth airflow traces.",
            "Draw a camera obscura demonstration in a darkened box, with a small aperture, an outside tree, inverted projected tree on the opposite wall, and two crossing light rays.",
            "Draw a botanical specimen station with a hand lens, a dissected flower, forceps, a water dish, a labeled sketch sheet, and a reference book held open nearby.",
        ],
        "heldout": [
            "Draw a seismograph demonstration with a suspended mass, a recording stylus, a rotating paper drum, a rigid frame, and a clearly labeled direction of ground motion.",
            "Draw a Foucault pendulum installation in a high museum atrium, with the long suspension, heavy bob, a circular marked floor, spectators at a safe distance, and the overhead support visible.",
            "Draw a working model of a lock on a canal, with two gates, a boat in the chamber, distinct upper and lower water levels, and labeled water-filling culverts.",
        ],
    },
}

TECHNICAL_DOMAINS = {
    "training_curves": (TRAINING_CURVES, HELDOUT_CURVES),
    "statecharts": (STATECHARTS, HELDOUT_STATECHARTS),
    "flowcharts": (FLOWCHARTS, HELDOUT_FLOWCHARTS),
    "system_architecture": (SYSTEMS, HELDOUT_SYSTEMS),
    "databases": (DATABASES, HELDOUT_DATABASES),
    "chip_design": (CHIPS, HELDOUT_CHIPS),
    "mathematics": (MATHEMATICS, HELDOUT_MATHEMATICS),
    "geometry": (GEOMETRY, HELDOUT_GEOMETRY),
}

VERSION_METADATA = {
    "version": VERSION,
    "train_count": 256,
    "heldout_count": 50,
    "domain_count": 16,
    "train_per_domain": 16,
    "heldout_per_domain": {name: 4 if name in ("training_curves", "statecharts") else 3
                           for name in (*TECHNICAL_DOMAINS, *ILLUSTRATION_SCENES)},
    "kinds": {"train": {"diagram": 128, "illustration": 128},
              "heldout": {"diagram": 26, "illustration": 24}},
    "split_unit": "Complete scenario/brief; domains remain shared across splits.",
    "selection": "Authored train and held-out lists, fixed order; no random split or style-size multiplication.",
    "chart_data": "Synthetic fixtures, explicitly labeled in every chart brief.",
    "reference_policy": "Original task descriptions inspired by the user's requested subjects and blog aesthetic; no copied art or reconstructed source prompts.",
    "scope": "Full-size illustrations and technically meaningful figures. No 56-pixel training target.",
}


def dataset(split: str) -> list[dict]:
    """Return independent mutable row objects in a stable, domain-balanced order."""
    if split not in {"train", "heldout"}:
        raise ValueError("split must be train or heldout")
    rows = []
    for domain, (train, heldout) in TECHNICAL_DOMAINS.items():
        entries = train if split == "train" else heldout
        for index, (subject, spec) in enumerate(entries):
            prompt = f"Draw {subject.lower()}. {STYLE} {TECHNICAL_STYLE}\n"
            if spec["type"] == "chart":
                prompt += "Label this as synthetic example data; plot the supplied data faithfully.\n"
            prompt += "Required figure content:\n" + json.dumps(spec, ensure_ascii=False, indent=2)
            rows.append(dict(id=f"{split}-{domain}-{index:02d}", kind="diagram", domain=domain,
                             subject=subject, prompt=prompt, spec=deepcopy(spec)))
    for domain, splits in ILLUSTRATION_SCENES.items():
        for index, scene in enumerate(splits[split]):
            subject = scene.removeprefix("Draw ").rstrip(".")
            rows.append(dict(id=f"{split}-{domain}-{index:02d}", kind="illustration", domain=domain,
                             subject=subject, prompt=f"{scene} {STYLE}",
                             spec=dict(type="scene", required_content=scene)))
    return rows


def audit() -> dict:
    """Deterministic content checks; these do not claim human-rated diversity."""
    from collections import Counter
    train, heldout = dataset("train"), dataset("heldout")
    if len(train) != 256 or len(heldout) != 50:
        raise ValueError("dataset size changed")
    all_rows = train + heldout
    if len({r["id"] for r in all_rows}) != len(all_rows):
        raise ValueError("duplicate ID")
    if len({r["prompt"] for r in all_rows}) != len(all_rows):
        raise ValueError("duplicate prompt")
    if {r["subject"].casefold() for r in train} & {r["subject"].casefold() for r in heldout}:
        raise ValueError("scenario occurs in both splits")
    for row in all_rows:
        spec = row["spec"]
        if spec["type"] == "directed_graph":
            identifiers = [n["id"] for n in spec["nodes"]]
            if len(set(identifiers)) != len(identifiers):
                raise ValueError("duplicate node")
            if any(e["source"] not in identifiers or e["target"] not in identifiers for e in spec["edges"]):
                raise ValueError("edge references unknown node")
            if spec.get("initial") is not None and spec["initial"] not in identifiers:
                raise ValueError("initial state missing")
            if any(node not in identifiers for node in (*spec.get("terminal", []), *spec.get("decisions", []))):
                raise ValueError("terminal or decision node missing")
        elif spec["type"] == "chart":
            if any(len(s["values"]) != len(spec["x_axis"]["values"]) for s in spec["series"]):
                raise ValueError("chart lengths differ")
            lo, hi = spec["y_axis"]["bounds"]
            if any(not lo <= y <= hi for s in spec["series"] for y in s["values"]):
                raise ValueError("chart value outside explicit bounds")
            if "error_bars" in spec:
                bars = spec["error_bars"]
                if len(bars["lower"]) != len(spec["x_axis"]["values"]) or len(bars["upper"]) != len(bars["lower"]):
                    raise ValueError("error bar lengths differ")
                if any(not lo <= low <= mean <= high <= hi for low, mean, high in
                       zip(bars["lower"], spec["series"][0]["values"], bars["upper"])):
                    raise ValueError("invalid error bar bounds")
        elif spec["type"] == "database_schema":
            fields = {f"{table['name']}.{column.split()[0]}": column for table in spec["tables"] for column in table["columns"]}
            for relation in spec["relations"]:
                if relation["from_field"] not in fields or relation["to_field"] not in fields:
                    raise ValueError("relationship references unknown field")
                if "FK" not in fields[relation["from_field"]] or "PK" not in fields[relation["to_field"]]:
                    raise ValueError("relationship markers do not match")
    return dict(version=VERSION, counts={"train": len(train), "heldout": len(heldout)},
                by_domain={split: dict(Counter(row["domain"] for row in rows)) for split, rows in (("train",train),("heldout",heldout))},
                by_kind={split: dict(Counter(row["kind"] for row in rows)) for split, rows in (("train",train),("heldout",heldout))},
                unique_prompts=len({r["prompt"] for r in all_rows}), exact_scenario_overlap=0,
                graph_references_valid=True, chart_dimensions_valid=True, database_references_valid=True,
                limitations=["Shared domains and general visual vocabulary across splits.",
                             "No automatic check establishes aesthetic diversity or visual correctness.",
                             "Illustration briefs include interpretive detail and still need human preference review."])


if __name__ == "__main__":
    print(json.dumps(audit(), indent=2))
