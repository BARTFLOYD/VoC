cmake_minimum_required(VERSION 3.22.1)
project(voc_android_bridge LANGUAGES CXX)
add_library(voc_android_bridge SHARED ../../../../../native/cpp/voc_bridge.cpp)
target_compile_features(voc_android_bridge PRIVATE cxx_std_17)
