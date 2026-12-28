import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import type { SavedSpeakingReview, SavedWritingReview } from "../types";

export type SavedReviewDetail = SavedSpeakingReview | SavedWritingReview;

const LOCAL_REVIEWS_KEY = "ortho_saved_reviews_v1";
const MAX_LOCAL_REVIEWS = 30;

function readLocalCache(): Record<string, SavedReviewDetail> {
  try {
    const raw = localStorage.getItem(LOCAL_REVIEWS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCache(cache: Record<string, SavedReviewDetail>) {
  // Keep only the most recent MAX_LOCAL_REVIEWS entries in localStorage
  const entries = Object.values(cache)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, MAX_LOCAL_REVIEWS);

  const trimmed: Record<string, SavedReviewDetail> = {};
  for (const item of entries) {
    trimmed[item.id] = item;
  }

  try {
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage is near quota, keep half the cache and retry once
    const smaller: Record<string, SavedReviewDetail> = {};
    for (const item of entries.slice(0, Math.floor(MAX_LOCAL_REVIEWS / 2))) {
      smaller[item.id] = item;
    }
    try {
      localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(smaller));
    } catch {
      // ignore quota failure
    }
  }
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function saveReviewDetail(
  review: SavedReviewDetail,
  userId?: string,
): Promise<void> {
  const clean = stripUndefined(review);
  const cache = readLocalCache();
  cache[clean.id] = clean;
  writeLocalCache(cache);

  if (!userId) return;

  try {
    const ref = doc(db, "users", userId, "reviews", clean.id);
    await setDoc(ref, clean);
  } catch (error) {
    console.error("Error saving review detail to Firestore:", error);
  }
}

export async function loadReviewDetail<T extends SavedReviewDetail>(
  id: string,
  userId?: string,
): Promise<T | null> {
  const cache = readLocalCache();
  if (cache[id]) {
    return cache[id] as T;
  }

  if (!userId) return null;

  try {
    const ref = doc(db, "users", userId, "reviews", id);
    const snapshot = await getDoc(ref);
    if (!snapshot.exists()) return null;

    const data = snapshot.data() as T;
    cache[id] = data;
    writeLocalCache(cache);
    return data;
  } catch (error) {
    console.error("Error loading review detail from Firestore:", error);
    return null;
  }
}

export async function deleteReviewDetail(
  id: string,
  userId?: string,
): Promise<void> {
  const cache = readLocalCache();
  if (id in cache) {
    delete cache[id];
    writeLocalCache(cache);
  }

  if (!userId) return;

  try {
    const ref = doc(db, "users", userId, "reviews", id);
    await deleteDoc(ref);
  } catch (error) {
    console.error("Error deleting review detail from Firestore:", error);
  }
}

export async function deleteAllUserReviews(userId: string): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_REVIEWS_KEY);
  } catch {
    // ignore storage failure
  }

  try {
    const colRef = collection(db, "users", userId, "reviews");
    const snap = await getDocs(colRef);
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (error) {
    console.error("Error clearing user reviews subcollection:", error);
  }
}
