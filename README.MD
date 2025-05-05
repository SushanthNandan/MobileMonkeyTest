Command to run :

npm run install:all

npm install pm2 -g     

node src/monkey_runner.js --app=my11circle-prod --timeout=2



Start frontend : 

cd to frontend % npm start

Start backend : 

cd to backend % node server.js

Start backend and front end:
pm2 start ecosystem.config.js --env development
pm2 start ecosystem.config.js --env production

pm2 restart smart-monkey-backend
pm2 restart smart-monkey-frontend 
pm2 logs
pm2 list

pm2 stop smart-monkey-backend
pm2 stop smart-monkey-frontend

pm2 start smart-monkey-frontend
pm2 start smart-monkey-backend

curl --location 'http://localhost:5001/api/update-config'   
--header 'Content-Type: application/json'   
--data '{
"product": "my11circle",
"configType": "screen_config",
"newConfig": {
"GameScreen": {
"keywords": ["Game Started"],
"timeout": 90
}
}
}'

curl --location 'http://localhost:5001/api/update-config'   
--header 'Content-Type: application/json'   
--data '{
"product": "my11circle",
"configType": "deeplink_config",
"newConfig": {
"deeplinks": [
"https://www.my11circle.com/lobby/"
]

    }

}'

curl --location 'http://localhost:5001/api/update-crash-config'   
--header 'Content-Type: application/json'   
--data '{
"product": "my11circle",
"newConfig": ["RELAUNCH", "Something went wrong", "FATAL EXCEPTION"]
}'

curl --location 'http://localhost:5001/api/update-config'   
--header 'Content-Type: application/json'   
--data '{
"product": "my11circle",
"configType": "app_config",
"newConfig": {
"appName": "My11Circle",
"packageName": "com.my11circle.android.stage",
"activityName": "com.my11circle.android.stage/com.games24x7.coregame.common.deeplink.DeepLinkActivity",
"processName": "com.my11circle."
}
}'

curl --location 'http://localhost:5001/api/update-monkey-config'   
--header 'Content-Type: application/json'   
--data '{
"product": "my11circle",
"newConfig": {
"seed": "1",
"throttle": "5000",
"event-count": "10000",
"pct-syskeys": "2",
"pct-touch": "25",
"pct-majornav": "2",
"pct-motion": "2",
"pct-trackball": "25",
"pct-nav": "2",
"pct-anyevent": "25",
"pct-appswitch": "2"
}
}'

Key Entries

Section	Meaning
Native Heap	Memory used by C/C++ code in the app.
Dalvik Heap	Memory used by the Java/Kotlin VM (now ART).
Dalvik Other	Other memory used by Dalvik runtime (JIT code, internals).
.so mmap / .apk mmap / .dex mmap / .ttf mmap	Memory used by shared libs, app binary, dex files, fonts, etc.
GL mtrack / EGL mtrack	GPU memory used for rendering.
Unknown	Memory not categorized (could be leaks).
TOTAL	Total app memory usage = 542 MB of RAM and 122 MB swap.