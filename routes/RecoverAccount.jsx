import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import styles from "./RecoverAccount.module.css";
import { userAPI, cryptoAPI } from "../../services/api";
import { deriveBackupKey, decryptData, importKey, unwrapKey } from "../../utils/crypto";
import { storeLocalItem } from "../../services/keyStorage";

export default function RecoverAccount() {
  const [mnemonic, setMnemonic] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const coupleId = localStorage.getItem("coupleId");

  const handleRecover = async (e) => {
    e.preventDefault();
    if (!mnemonic.trim()) return toast.error("Please enter your recovery phrase.");
    if (!coupleId) return toast.error("You must be logged in to recover keys.");

    setLoading(true);

    try {
      // 1. Derive the Backup Key from the Mnemonic
      const backupKey = await deriveBackupKey(mnemonic.trim());

      // 2. Fetch the Encrypted Private Key Backup from Backend
      const backupData = await userAPI.getKeyBackup(coupleId, true);
      
      if (!backupData || !backupData.ciphertext) {
        throw new Error("No backup found on server.");
      }

      // 3. Decrypt the Private Key
      const privateKeyJsonStr = await decryptData(backupData, backupKey);
      const privateKeyJWK = JSON.parse(privateKeyJsonStr);
      const privateKey = await importKey(privateKeyJWK, "private");

      // 4. Store Private Key
      await storeLocalItem("privateKey", privateKey);
      console.log("✅ Private Key recovered.");

      // 5. Recover the Couple Key (using the restored Private Key)
      // We fetch the encrypted couple key that is stored on the server (wrapped with our public key)
      const coupleKeyData = await cryptoAPI.getEncryptedCoupleKey(coupleId);
      
      if (coupleKeyData && coupleKeyData.encryptedKey) {
        const coupleKey = await unwrapKey(coupleKeyData.encryptedKey, privateKey);
        await storeLocalItem("coupleKey", coupleKey);
        console.log("✅ Couple Key recovered.");
      } else {
        console.warn("⚠️ Couple Key not found on server. You may need to sync with partner.");
      }

      toast.success("Account recovered successfully!");
      navigate("/dashboard");

    } catch (err) {
      console.error("Recovery failed:", err);
      toast.error("Recovery failed. Check your phrase and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h2>Recover Account 🔐</h2>
        <p className={styles.description}>
          Enter your 12-word recovery phrase to restore your encryption keys and access your messages.
        </p>

        <form onSubmit={handleRecover}>
          <textarea
            className={styles.textarea}
            value={mnemonic}
            onChange={(e) => setMnemonic(e.target.value)}
            placeholder="Enter your 12 words here..."
            rows={4}
          />
          
          <div className={styles.actions}>
            <button 
              type="button" 
              className={styles.cancelBtn} 
              onClick={() => navigate("/dashboard")}
              disabled={loading}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className={styles.recoverBtn}
              disabled={loading}
            >
              {loading ? "Recovering..." : "Restore Keys"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}