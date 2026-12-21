#include <cstdint>

extern "C" int voc_native_policy_check(int approved, int critical_risk) noexcept {
    if ((approved != 0 && approved != 1) || (critical_risk != 0 && critical_risk != 1)) return -1;
    return approved == 1 ? 1 : 0;
}
