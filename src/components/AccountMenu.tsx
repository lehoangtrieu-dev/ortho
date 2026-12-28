import { useState, useEffect, useRef } from "react";
import { motion, cubicBezier } from "framer-motion";
import { signInWithPopup, signOut, deleteUser } from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import { deleteDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { deleteAllUserReviews } from "../lib/reviews";
import { useAuth } from "../lib/auth";
import { Settings, BookOpen, LogIn, LogOut, Trash } from "lucide-react";

interface Props {
  isSettings: boolean;
  isWords: boolean;
  setIsSettings: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenWords: () => void;
}

export const AccountMenu = ({
  isSettings,
  isWords,
  setIsSettings,
  onOpenWords,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, setUser } = useAuth();

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
      window.location.reload();
    } catch (error) {
      console.log(error);
    }
  };

  const handleLogout = async () => {
    const isConfirmed = window.confirm("Are you sure you want to sign out?");
    if (isConfirmed) {
      await signOut(auth);
      localStorage.clear();
      setUser(null);
      window.location.reload();
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;

    const isConfirmed = window.confirm(
      "WARNING: Are you sure you want to permanently delete your account? This cannot be undone.",
    );
    if (!isConfirmed) return;

    try {
      await deleteAllUserReviews(user.uid);
      await deleteDoc(doc(db, "users", user.uid));
      await deleteUser(user);
      localStorage.clear();
      setUser(null);
      alert("Account deleted successfully.");
      window.location.reload();
    } catch (error) {
      alert("An error occurred while deleting your account.");
      console.log(error);
    }
  };

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const wordsButton = !isWords && (
    <button
      type="button"
      onClick={() => {
        onOpenWords();
        setIsOpen(false);
      }}
      className="w-full flex items-center px-4 py-2.5 text-[10px] uppercase tracking-widest text-blue-950/70 hover:bg-blue-950/5 hover:text-blue-950 transition-colors cursor-pointer"
    >
      <BookOpen size={14} />
      <span className="ml-3">Words</span>
    </button>
  );

  const settingsButton = !isSettings && (
    <button
      type="button"
      onClick={() => {
        setIsSettings(true);
        setIsOpen(false);
      }}
      className="w-full flex items-center px-4 py-2.5 text-[10px] uppercase tracking-widest text-blue-950/70 hover:bg-blue-950/5 hover:text-blue-950 transition-colors cursor-pointer"
    >
      <Settings size={14} />
      <span className="ml-3">Settings</span>
    </button>
  );

  return (
    <div className="relative flex items-center" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => !prev);
        }}
        className="flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
      >
        <img
          src={
            user?.photoURL ||
            "https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/blue.jpg"
          }
          alt="Profile"
          className="block size-7 rounded-full"
        />
      </button>
      {isOpen && (
        <motion.div
          className="absolute top-full right-0 mt-2 w-56 bg-white/90 backdrop-blur-md border border-blue-950/15 rounded-md shadow-xl shadow-blue-950/15 z-50 overflow-hidden"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: cubicBezier(0, 1, 0, 1) }}
        >
          {user ? (
            <div className="flex flex-col">
              <div className="px-4 py-3 border-b border-blue-950/10 bg-blue-950/2">
                <p className="text-xs text-blue-950 font-bold truncate">
                  {user.displayName}
                </p>
                <p className="text-[10px] text-blue-950/50 truncate lowercase">
                  {user.email}
                </p>
              </div>

              {wordsButton}
              {settingsButton}

              <div className="h-px w-full bg-blue-950/10" />

              <button
                onClick={() => {
                  handleLogout();
                  setIsOpen(false);
                }}
                className="w-full flex items-center px-4 py-2.5 text-[10px] uppercase tracking-widest text-blue-950/70 hover:bg-blue-950/5 hover:text-blue-950 transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span className="ml-3">Sign Out</span>
              </button>

              <button
                onClick={() => {
                  handleDeleteAccount();
                  setIsOpen(false);
                }}
                className="w-full flex items-center px-4 py-2.5 text-[10px] uppercase tracking-widest text-rose-600/70 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <Trash size={14} />
                <span className="ml-3">Delete Account</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col py-1">
              <button
                onClick={() => {
                  handleLogin();
                  setIsOpen(false);
                }}
                className="w-full flex items-center px-4 py-2.5 text-[10px] uppercase tracking-widest text-blue-950/70 hover:bg-blue-950/5 hover:text-blue-950 transition-colors cursor-pointer"
              >
                <LogIn size={14} />
                <span className="ml-3">Sign in with Google</span>
              </button>

              {wordsButton}
              {settingsButton}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
