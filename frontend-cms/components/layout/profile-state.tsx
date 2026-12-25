import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { CmsAccount } from "@/lib/cms-api";

type CmsProfile = {
  name: string;
  username: string;
  email: string;
  avatarUrl: string | null;
};

type ProfileState = {
  profile: CmsProfile;
  setAccountProfile: (account: CmsAccount) => void;
  resetProfile: () => void;
};

const ProfileStateContext = createContext<ProfileState | null>(null);
const defaultProfile: CmsProfile = {
  name: "Admin",
  username: "",
  email: "",
  avatarUrl: null,
};

export function ProfileStateProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<CmsProfile>(defaultProfile);

  const resetProfile = useCallback(() => {
    setProfile(defaultProfile);
  }, []);

  const setAccountProfile = useCallback((account: CmsAccount) => {
    setProfile({
      name: account.name,
      username: account.email.split("@")[0] ?? "",
      email: account.email,
      avatarUrl: account.avatarUrl,
    });
  }, []);

  return (
    <ProfileStateContext.Provider
      value={{ profile, setAccountProfile, resetProfile }}
    >
      {children}
    </ProfileStateContext.Provider>
  );
}

export function useProfileState() {
  const context = useContext(ProfileStateContext);
  if (!context) {
    throw new Error("useProfileState must be used within ProfileStateProvider.");
  }
  return context;
}

export function getProfileInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "DA"
  );
}
