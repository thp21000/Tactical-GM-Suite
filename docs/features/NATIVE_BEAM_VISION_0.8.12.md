# Stable fractional cone angles

Round the feathered inner angle to two decimal places to avoid binary floating-point representation differences (e.g. 30 × .72). This makes the SDK readback and test fixture deterministic without changing the configured outer angle or wall protections. The 0.8.11 CI was still running when this correction was made. Live validation is pending.
