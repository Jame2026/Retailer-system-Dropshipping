import type { ParentComponent } from 'solid-js';
import { Camera, Loader2 } from 'lucide-solid';
export interface ProfileAvatarUploaderProps {
  avatarUrl: string | null;
  displayName: string;
  uploading: boolean;
  onFilePicked: (event: Event & {
    currentTarget: HTMLInputElement;
    target: HTMLInputElement;
  }) => void;
}
export const ProfileAvatarUploader: ParentComponent<ProfileAvatarUploaderProps> = props => {
  let fileInputRef!: HTMLInputElement;
  return <div class="relative group w-24 h-24 sm:w-28 sm:h-28 shrink-0">
      <div class="w-full h-full rounded-2xl overflow-hidden ring-4 ring-white shadow-md bg-gradient-to-br from-teal-50 via-emerald-50 to-teal-100/80 border border-teal-200/80 flex items-center justify-center">
        {props.avatarUrl ? <img src={props.avatarUrl} alt={props.displayName} class="w-full h-full object-cover" /> : <span class="text-3xl sm:text-4xl font-extrabold text-teal-700">{props.displayName[0]?.toUpperCase() || 'A'}</span>}
      </div>
      <button type="button" onClick={() => fileInputRef.click()} disabled={props.uploading} title="Upload a new photo" class="absolute inset-0 rounded-2xl bg-teal-950/40 opacity-0 group-hover:opacity-100 focus:opacity-100 flex flex-col items-center justify-center gap-1 transition-opacity disabled:cursor-wait">
        {props.uploading ? <Loader2 class="w-6 h-6 text-white animate-spin" /> : <><Camera class="w-5 h-5 text-white" /><span class="text-[10px] font-bold text-white uppercase tracking-wider">Change</span></>}
      </button>
      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" onChange={props.onFilePicked} />
    </div>;
};
