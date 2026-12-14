"use client";

import { useActionState } from "react";
import { saveProfile } from "./actions";

export function ProfileForm({ firstName, lastName, bio }: { firstName: string | null; lastName: string | null; bio: string }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  return <form action={action} className="profile-form">
    <label><span>Bio <span className="optional">(optional)</span></span><textarea name="bio" defaultValue={bio} maxLength={160} rows={3} aria-describedby="bio-help" /></label>
    <p id="bio-help" className="field-help">Up to 160 characters. Visible on your profile.</p>
    <div className="name-fields">
      <label>First name<input name="first_name" autoComplete="given-name" defaultValue={firstName ?? ""} required maxLength={80} /></label>
      <label>Last name<input name="last_name" autoComplete="family-name" defaultValue={lastName ?? ""} required maxLength={80} /></label>
    </div>
    <label><span>Profile photo <span className="optional">(optional)</span></span>
      <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help" />
    </label>
    <p id="photo-help" className="muted">JPEG, PNG, or WebP, up to 2 MB. Your photo is stored privately and cropped to a square.</p>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.success && <p className="form-success" role="status">{state.success}</p>}
    <button className="button" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
  </form>;
}
