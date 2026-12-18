const CACHE="duolingo-reconstruction-v32";
const APP_SHELL=[
 "./","./index.html","./game.js","./assets.css","./manifest.webmanifest",
 "./vendor/package/rive.js","./vendor/package/rive.wasm","./vendor/package/rive_fallback.wasm","./vendor/lottie_light.min.js","./assets/lottie-data.js","./assets/lottie-sad-data.js","./assets/lottie/duo_normal_mid_lesson.json","./assets/lottie/duo_in_lesson_reaching_crown.json","./assets/lottie/energy_animation_in_msne.json","./assets/lottie/duo_sad.json",
 "./assets/fonts/duolingosans_variable.ttf",
 "./assets/courses_and_languages.json",
 "./assets/android-images/drawable-nodpi-v4/square_duo.png","./assets/android-images/duo_happy.svg","./assets/android-images/duo_sad.svg","./assets/android-images/heart_active.svg","./assets/android-images/heart_inactive.svg","./assets/android-images/gem.svg","./assets/android-images/streak_flame.svg","./assets/android-images/streak_flame_off.svg",
 "./assets/android-images/course_flag_en.svg","./assets/android-images/course_flag_es.svg","./assets/android-images/course_flag_fr.svg","./assets/android-images/course_flag_de.svg","./assets/android-images/course_flag_it.svg","./assets/android-images/course_flag_ja.svg","./assets/android-images/course_flag_ko.svg","./assets/android-images/course_flag_pt.svg","./assets/android-images/course_flag_zs.svg",
 "./assets/rive/duo_breathe.riv","./assets/rive/duo_perfect_epic_03.riv",
 "./assets/rive/duo_prev_mistake_v1_16_deliv.riv","./assets/rive/lesson_complete_redesign_v72.riv",
 "./assets/audio/match_correct_a_a_01.mp3","./assets/audio/right_answer.mp3","./assets/audio/wrong_answer.mp3","./assets/audio/correct_answer_5_in_a_row_lightning_v2.mp3","./assets/audio/correct_answer_10_in_a_row_lightning_v2.mp3","./assets/audio/lessoncomplete_v6_l3.ogg","./assets/audio/lessoncomplete_perfectlesson_finalaudio.mp3","./assets/audio/lesson_complete.mp3","./assets/audio/lesson_failed.mp3","./assets/audio/cta_node_press_v3_l3.ogg","./assets/audio/cta_node_release_popup_quiet.wav","./assets/audio/cta_release_popup_close_quiet.wav","./assets/audio/cta_startlesson_release_swell_quiet.mp3","./assets/audio/cta_button_press_v4_l3.ogg","./assets/audio/cta_button_v3_l3.ogg"
];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith(caches.match(request).then(cached=>{
  if(cached)return cached;
  return fetch(request).then(response=>{
   if(response.ok&&response.type==="basic"){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy))}
   return response;
  }).catch(()=>request.destination==="document"?caches.match("./index.html"):new Response("",{status:503,statusText:"Offline asset unavailable"}));
 }));
});
