import { authClient } from "../utils/auth.client";
import { LogIn, LogOut } from "lucide-react";

export default function User() {
  const { data: session, isPending } = authClient.useSession();

  const handleSignIn = () => {
    authClient.signIn.social({
      provider: "github",
      callbackURL: window.location.pathname,
    });
  };

  const handleSignOut = async () => {
    await authClient.signOut();
  };

  if (isPending) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-700/50">
        <div className="w-8 h-8 rounded-full bg-gray-600 animate-pulse" />
        <span className="text-gray-400 text-sm">Loading...</span>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <button
        onClick={handleSignIn}
        className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-lg transition-colors"
      >
        <LogIn size={18} />
        <span>Sign In</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {session.user.image && (
        <img
          src={session.user.image}
          alt={session.user.name || "User avatar"}
          className="w-10 h-10 rounded-full border-2 border-gray-600"
        />
      )}
      <button
        onClick={handleSignOut}
        className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors"
      >
        <LogOut size={18} />
        <span>Sign Out</span>
      </button>
    </div>
  );
}

