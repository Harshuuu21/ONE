package app.one;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Small encrypted values. The key lives in the phone's keystore and cannot be copied out of it. */
final class SecureStore {
    static final String ACCESS_TOKEN = "accessToken";
    static final String REFRESH_TOKEN = "refreshToken";
    /** Lets this phone send payments, and nothing else. Present only while tracking is on. */
    static final String CAPTURE_TOKEN = "captureToken";
    static final String QUEUE = "queue";

    private static final String KEY_ALIAS = "one_store";
    private static final String CIPHER = "AES/GCM/NoPadding";
    private static final int IV_BYTES = 12;

    private final SharedPreferences prefs;

    SecureStore(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences("one_secure", Context.MODE_PRIVATE);
    }

    String get(String name) {
        String stored = prefs.getString(name, null);
        if (stored == null) return null;
        try {
            byte[] bytes = Base64.decode(stored, Base64.NO_WRAP);
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, bytes, 0, IV_BYTES));
            return new String(cipher.doFinal(bytes, IV_BYTES, bytes.length - IV_BYTES), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            // The key is gone, for example after a phone restore. The value cannot be read again.
            prefs.edit().remove(name).commit();
            return null;
        }
    }

    void set(String name, String value) {
        if (value == null) {
            prefs.edit().remove(name).commit();
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = cipher.getIV();
            byte[] secret = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] bytes = new byte[iv.length + secret.length];
            System.arraycopy(iv, 0, bytes, 0, iv.length);
            System.arraycopy(secret, 0, bytes, iv.length, secret.length);
            prefs.edit().putString(name, Base64.encodeToString(bytes, Base64.NO_WRAP)).commit();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("The phone could not store this safely", e);
        }
    }

    private static synchronized SecretKey key() throws GeneralSecurityException {
        try {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore");
            store.load(null);
            SecretKey known = (SecretKey) store.getKey(KEY_ALIAS, null);
            if (known != null) return known;
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(
                new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build());
            return generator.generateKey();
        } catch (java.io.IOException e) {
            throw new GeneralSecurityException(e);
        }
    }
}
