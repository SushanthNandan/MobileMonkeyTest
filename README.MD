Column	Meaning
PSS (Proportional Set Size)	Memory used by app, adjusted for shared libs. Best metric for memory usage.
Private Dirty	Memory uniquely used by the app (not shared with others).
Private Clean	Shared memory that's not modified.
SwapPss	How much memory is swapped out to disk (slows down the app).
Heap Size	Total size allocated to the app's heap (native or Dalvik).
Heap Alloc	How much heap memory is currently used.
Heap Free	How much heap memory is available.

Key Entries

Section	Meaning
Native Heap	Memory used by C/C++ code in the app.
Dalvik Heap	Memory used by the Java/Kotlin VM (now ART).
Dalvik Other	Other memory used by Dalvik runtime (JIT code, internals).
.so mmap / .apk mmap / .dex mmap / .ttf mmap	Memory used by shared libs, app binary, dex files, fonts, etc.
GL mtrack / EGL mtrack	GPU memory used for rendering.
Unknown	Memory not categorized (could be leaks).
TOTAL	Total app memory usage = 542 MB of RAM and 122 MB swap.