# CMake targets use the active Visual Studio x64 compiler. Dependencies that
# generate their own MSBuild projects choose their toolchain independently.
set(CMAKE_C_COMPILER cl)
set(CMAKE_CXX_COMPILER cl)

# A MinGW bin directory on PATH also makes its CMake packages and C headers
# discoverable. Those imports cannot be linked into this MSVC build.
file(TO_CMAKE_PATH "$ENV{PATH}" review_search_dirs)
foreach(review_dir IN LISTS review_search_dirs)
  get_filename_component(review_prefix "${review_dir}/.." ABSOLUTE)
  if(EXISTS "${review_prefix}/include/_mingw.h")
    list(APPEND CMAKE_IGNORE_PREFIX_PATH "${review_prefix}")
  endif()
endforeach()
list(REMOVE_DUPLICATES CMAKE_IGNORE_PREFIX_PATH)
unset(review_search_dirs)
unset(review_dir)
unset(review_prefix)
