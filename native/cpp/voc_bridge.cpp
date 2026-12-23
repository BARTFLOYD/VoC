#include <cstdint>

extern "C" int voc_native_policy_check(int approved, int critical_risk) noexcept {
    if ((approved != 0 && approved != 1) || (critical_risk != 0 && critical_risk != 1)) return -1;
    if (critical_risk == 1 && approved != 1) return 0;
    return approved == 1 ? 1 : 0;
}

#if __has_include(<jni.h>)
#include <jni.h>

extern "C" JNIEXPORT jint JNICALL
Java_com_voc_app_VocNative_policyCheck(JNIEnv*, jobject, jint approved, jint critical_risk) {
    return static_cast<jint>(voc_native_policy_check(static_cast<int>(approved), static_cast<int>(critical_risk)));
}
#endif
