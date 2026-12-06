# হাজিরা খাতা (Hajira Khata)

প্রাথমিক বিদ্যালয়ের ডিজিটাল দৈনিক হাজিরা অ্যাপ। সম্পূর্ণ বাংলা, ইন্টারনেট ছাড়া চলে।

## APK বানানোর নিয়ম
1. এই ফোল্ডারের সব ফাইল GitHub রিপোজিটরিতে আপলোড করুন (`.github` ফোল্ডারসহ)।
2. রিপোজিটরির **Actions** ট্যাবে "Build Android APK" নিজে থেকে চলবে (প্রায় ৫–৮ মিনিট)।
3. শেষ হলে **Releases** (ডান পাশে) থেকে `Hajira-Khata.apk` ডাউনলোড করুন, অথবা Actions-এর রান খুলে **Artifacts → Hajira-Khata-APK** থেকে নিন।

## কোড কোথায়
- অ্যাপের পুরো ইন্টারফেস: `app/src/main/assets/www/` (`index.html`, `style.css`, `app.js`)
- Android অংশ ও PDF/শেয়ার/প্রিন্ট: `app/src/main/java/`
