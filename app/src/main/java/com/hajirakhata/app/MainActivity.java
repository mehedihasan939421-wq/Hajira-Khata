package com.hajirakhata.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PdfPrint;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {

    private static final String HOME = "https://appassets.androidplatform.net/assets/www/index.html";

    private WebViewAssetLoader assetLoader;
    private WebView web;
    private WebView printWeb; // PDF তৈরির সময় ব্যবহৃত লুকানো WebView
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain("appassets.androidplatform.net")
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // অ্যাপের নিজের পাতা অ্যাপেই খুলবে; হোয়াটসঅ্যাপ, ফোন, ই-মেইল ইত্যাদি লিংক বাইরের অ্যাপে খুলবে
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "লিংকটি খোলা যায়নি", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl(HOME);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.handleBack&&window.handleBack()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) MainActivity.super.onBackPressed();
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.dispatchEvent(new Event('pagehide'))", null);
    }

    /* ---------------- JavaScript থেকে ডাকা হয় ---------------- */
    private class Bridge {
        @JavascriptInterface
        public void exportPdf(final String html, final String name, final String mode) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startExport(html, name, mode);
                }
            });
        }
    }

    private PrintAttributes attrs() {
        return new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape())
                .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                .setMinMargins(new PrintAttributes.Margins(250, 250, 250, 250))
                .build();
    }

    private void startExport(String html, final String name, final String mode) {
        toast("PDF তৈরি হচ্ছে, একটু অপেক্ষা করুন...");
        printWeb = new WebView(this);
        printWeb.getSettings().setJavaScriptEnabled(true); // শুধু নিজের তৈরি হাজিরার পাতা ভাগ করার জন্য
        printWeb.setWebViewClient(new WebViewClient() {
            private boolean done = false;

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (done) return;
                done = true;
                waitReady(name, mode, 0);
            }
        });
        printWeb.loadDataWithBaseURL("https://appassets.androidplatform.net/", html, "text/html", "UTF-8", null);
    }

    // পাতা ভাগ শেষ হওয়া পর্যন্ত অপেক্ষা (সর্বোচ্চ প্রায় ৮ সেকেন্ড)
    private void waitReady(final String name, final String mode, final int tries) {
        printWeb.evaluateJavascript("document.body ? document.body.getAttribute('data-ready') : null", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if ("\"1\"".equals(v) || tries >= 32) {
                    process(name, mode);
                } else {
                    handler.postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            waitReady(name, mode, tries + 1);
                        }
                    }, 250);
                }
            }
        });
    }

    private void process(String name, String mode) {
        final PrintDocumentAdapter adapter = printWeb.createPrintDocumentAdapter(name);
        if ("print".equals(mode)) {
            printSystem(adapter, name);
            return;
        }
        final File file = new File(new File(getCacheDir(), "pdf"), name + ".pdf");
        final boolean share = "share".equals(mode);
        try {
            new PdfPrint(attrs()).print(adapter, file, new PdfPrint.Callback() {
                @Override
                public void onDone(final boolean ok) {
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (!ok || !file.exists() || file.length() == 0) {
                                toast("PDF তৈরি হয়নি। প্রিন্ট মেনু থেকে “Save as PDF” বেছে নিন।");
                                printSystem(printWeb.createPrintDocumentAdapter(file.getName()), file.getName());
                                return;
                            }
                            if (share) sharePdf(file); else saveToDownloads(file);
                        }
                    });
                }
            });
        } catch (Throwable t) {
            // সরাসরি তৈরি না হলে সিস্টেমের প্রিন্ট মেনু (Save as PDF সহ) খুলবে
            printSystem(printWeb.createPrintDocumentAdapter(name), name);
        }
    }

    private void printSystem(PrintDocumentAdapter adapter, String name) {
        try {
            PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
            pm.print(name, adapter, attrs());
        } catch (Exception e) {
            toast("প্রিন্ট মেনু খোলা যায়নি");
        }
    }

    private void sharePdf(File file) {
        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/pdf");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.putExtra(Intent.EXTRA_SUBJECT, "হাজিরা খাতা");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "হাজিরা খাতা শেয়ার করুন"));
        } catch (Exception e) {
            toast("শেয়ার করা যায়নি");
        }
    }

    private void saveToDownloads(File src) {
        try {
            String shown;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, src.getName());
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/HajiraKhata");
                ContentResolver cr = getContentResolver();
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("insert failed");
                OutputStream out = cr.openOutputStream(uri);
                copy(src, out);
                shown = "Downloads/HajiraKhata";
            } else {
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) throw new Exception("no dir");
                dir.mkdirs();
                File dst = new File(dir, src.getName());
                copy(src, new FileOutputStream(dst));
                shown = dst.getParent();
            }
            Toast.makeText(this, "PDF সেভ হয়েছে: " + shown + "/" + src.getName(), Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            toast("PDF সেভ করা যায়নি");
        }
    }

    private static void copy(File src, OutputStream out) throws Exception {
        InputStream in = new FileInputStream(src);
        try {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            out.flush();
        } finally {
            in.close();
            out.close();
        }
    }

    private void toast(String m) {
        Toast.makeText(this, m, Toast.LENGTH_SHORT).show();
    }
}
