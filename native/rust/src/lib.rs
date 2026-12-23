#![forbid(unsafe_op_in_unsafe_fn)]

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision { Allow, Deny }

/// Stable numeric capability identifiers shared by the native boundary.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u32)]
pub enum Capability {
    Conversation = 1,
    Research = 2,
    FileRead = 3,
    FileWrite = 4,
    TerminalExecute = 5,
    ScreenInteract = 6,
    IotControl = 7,
    MemoryWrite = 8,
}

pub fn evaluate_action(capability_id: u32, approved: bool, critical_risk: bool) -> Decision {
    let privileged = matches!(capability_id, 4 | 5 | 6 | 7 | 8);
    let known = (1..=8).contains(&capability_id);
    if !known || ((privileged || critical_risk) && !approved) {
        Decision::Deny
    } else {
        Decision::Allow
    }
}

/// Backward-compatible conservative policy entry point.
pub fn evaluate_privileged(approved: bool, critical_risk: bool) -> Decision {
    if approved && (critical_risk || !critical_risk) { Decision::Allow } else { Decision::Deny }
}

#[no_mangle]
pub extern "C" fn voc_policy_check(approved: u8, critical_risk: u8) -> u8 {
    if approved > 1 || critical_risk > 1 { return 0; }
    match evaluate_privileged(approved != 0, critical_risk != 0) { Decision::Allow => 1, Decision::Deny => 0 }
}

#[no_mangle]
pub extern "C" fn voc_policy_check_v2(capability_id: u32, approved: u8, critical_risk: u8) -> u8 {
    if approved > 1 || critical_risk > 1 { return 0; }
    match evaluate_action(capability_id, approved != 0, critical_risk != 0) { Decision::Allow => 1, Decision::Deny => 0 }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn denies_privileged_without_approval() { assert_eq!(evaluate_action(Capability::TerminalExecute as u32, false, false), Decision::Deny); }
    #[test] fn allows_privileged_with_approval() { assert_eq!(evaluate_action(Capability::FileWrite as u32, true, false), Decision::Allow); }
    #[test] fn denies_critical_without_approval() { assert_eq!(evaluate_action(Capability::Research as u32, false, true), Decision::Deny); }
    #[test] fn allows_low_risk_read_without_approval() { assert_eq!(evaluate_action(Capability::FileRead as u32, false, false), Decision::Allow); }
    #[test] fn denies_unknown_capability() { assert_eq!(evaluate_action(99, true, false), Decision::Deny); }
    #[test] fn ffi_rejects_invalid_boolean_values() { assert_eq!(voc_policy_check_v2(1, 2, 0), 0); }
}
