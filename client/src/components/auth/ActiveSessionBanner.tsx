import { useNavigate } from "@solidjs/router";
import { AdminProfile } from "../../services/authService";
import { ParentComponent } from "solid-js";
export interface ActiveSessionBannerProps {
  user: AdminProfile;
  onLogout: () => void;
}
export const ActiveSessionBanner: ParentComponent<ActiveSessionBannerProps> = __props => {
  const navigate = useNavigate();
  return <div class="p-4 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-between">
      <div>
        <p class="text-xs font-bold text-slate-900">Current Session: {__props.user.name}</p>
        <p class="text-[11px] text-teal-700 font-medium">
          Logged in as [{__props.user.role.toUpperCase()}] ({__props.user.email})
        </p>
      </div>
      <div class="flex items-center gap-2">
        <button onClick={() => navigate('/admin')} class="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold hover:bg-teal-500 shadow-sm">
          Dashboard →
        </button>
        <button onClick={__props.onLogout} class="px-2.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50">
          Logout
        </button>
      </div>
    </div>;
};
