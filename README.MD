Command to run : 
node monkey_runner.js --app=my11circle --timeout=1

Key Entries

Section	Meaning
Native Heap	Memory used by C/C++ code in the app.
Dalvik Heap	Memory used by the Java/Kotlin VM (now ART).
Dalvik Other	Other memory used by Dalvik runtime (JIT code, internals).
.so mmap / .apk mmap / .dex mmap / .ttf mmap	Memory used by shared libs, app binary, dex files, fonts, etc.
GL mtrack / EGL mtrack	GPU memory used for rendering.
Unknown	Memory not categorized (could be leaks).
TOTAL	Total app memory usage = 542 MB of RAM and 122 MB swap.