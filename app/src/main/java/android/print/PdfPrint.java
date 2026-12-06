package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;

/**
 * WebView থেকে সরাসরি PDF ফাইল তৈরির সহায়ক ক্লাস।
 * LayoutResultCallback ও WriteResultCallback এর কনস্ট্রাক্টর শুধু android.print প্যাকেজ থেকে পাওয়া যায়,
 * তাই এই ক্লাসটি ওই প্যাকেজেই রাখা হয়েছে।
 */
public class PdfPrint {

    public interface Callback {
        void onDone(boolean ok);
    }

    private final PrintAttributes attributes;

    public PdfPrint(PrintAttributes attributes) {
        this.attributes = attributes;
    }

    public void print(final PrintDocumentAdapter adapter, final File file, final Callback callback) {
        adapter.onLayout(null, attributes, new CancellationSignal(),
                new PrintDocumentAdapter.LayoutResultCallback() {
                    @Override
                    public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                        ParcelFileDescriptor fd = null;
                        try {
                            File dir = file.getParentFile();
                            if (dir != null && !dir.exists()) dir.mkdirs();
                            fd = ParcelFileDescriptor.open(file,
                                    ParcelFileDescriptor.MODE_CREATE
                                            | ParcelFileDescriptor.MODE_TRUNCATE
                                            | ParcelFileDescriptor.MODE_READ_WRITE);
                            final ParcelFileDescriptor out = fd;
                            adapter.onWrite(new PageRange[]{PageRange.ALL_PAGES}, out,
                                    new CancellationSignal(),
                                    new PrintDocumentAdapter.WriteResultCallback() {
                                        @Override
                                        public void onWriteFinished(PageRange[] pages) {
                                            closeQuietly(out);
                                            callback.onDone(true);
                                        }

                                        @Override
                                        public void onWriteFailed(CharSequence error) {
                                            closeQuietly(out);
                                            callback.onDone(false);
                                        }

                                        @Override
                                        public void onWriteCancelled() {
                                            closeQuietly(out);
                                            callback.onDone(false);
                                        }
                                    });
                        } catch (Exception e) {
                            closeQuietly(fd);
                            callback.onDone(false);
                        }
                    }

                    @Override
                    public void onLayoutFailed(CharSequence error) {
                        callback.onDone(false);
                    }

                    @Override
                    public void onLayoutCancelled() {
                        callback.onDone(false);
                    }
                }, null);
    }

    private static void closeQuietly(ParcelFileDescriptor fd) {
        try {
            if (fd != null) fd.close();
        } catch (Exception ignored) {
        }
    }
}
