#![forbid(unsafe_op_in_unsafe_fn)]

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision { Allow, Deny }

/// Privileged actions require action-scoped explicit user approval.
pub fn evaluate_privileged(approved: bool, _critical_risk: bool) -> Decision {
    if approved { Decision::Allow } else { Decision::Deny }
}

#[no_mangle]
pub extern "C" fn voc_policy_check(approved: u8, critical_risk: u8) -> u8 {
    match evaluate_privileged(approved != 0, critical_risk != 0) { Decision::Allow => 1, Decision::Deny => 0 }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn denies_without_approval() { assert_eq!(evaluate_privileged(false, false), Decision::Deny); }
    #[test] fn allows_with_approval() { assert_eq!(evaluate_privileged(true, true), Decision::Allow); }
}
