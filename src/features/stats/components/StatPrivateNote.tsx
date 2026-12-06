import {useState} from "react";
import {Pencil,Lock} from "lucide-react";
import {useI18n} from "../../../i18n";
import type {StatTrackedToken} from "../statTypes";
import {MAX_NOTE_CHARS,resolvePrivateNote} from "../services/statPrivateNoteModel";
import type {PrivateNotesController} from "../hooks/usePrivateNotes";
export function StatPrivateNote({token,controller}:{token:StatTrackedToken;controller:PrivateNotesController}){
 const {t}=useI18n();
 const note=resolvePrivateNote(token,controller.doc);
 const [draft,setDraft]=useState<string|null>(null),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const [baseline,setBaseline]=useState("");
 const signature=JSON.stringify([token.privateNoteRef?.id,token.notes]);
 const blocked=!controller.ready||controller.error||note.status==="missing"||note.status==="conflict";
 return <section className="stat-ws-private-note">
  <div className="stat-ws-private-note__header"><span><Lock size={12}/> {t("stats.privateNotes.title")}</span>
   {draft===null?<button type="button" className="stat-ws-icon-button" disabled={blocked||note.status==="legacy"} aria-label={t("stats.privateNotes.edit")} title={t("stats.privateNotes.edit")} onClick={()=>{setDraft(note.text);setBaseline(signature);setFailed(false);}}><Pencil size={14}/></button>:null}
  </div>
  {note.status==="legacy"||note.text?<p className="stat-ws-note">{note.text}</p>:null}
  {controller.error?<p role="alert">{t("stats.privateNotes.storageError")} <button type="button" onClick={()=>void controller.refresh()}>{t("stats.privateNotes.retry")}</button></p>:null}
  {controller.ready&&(note.status==="missing"||note.status==="conflict")?<p role="alert">{t("stats.privateNotes."+note.status)}</p>:null}
  {note.status==="legacy"?<p>{t("stats.privateNotes.legacy")}</p>:null}
  {draft!==null?<form className="stat-form" onSubmit={event=>{event.preventDefault();if(busy||blocked||signature!==baseline||draft.length>MAX_NOTE_CHARS)return;setBusy(true);setFailed(false);void controller.save(token,draft).then(()=>setDraft(null)).catch(error=>{console.warn("[Stats note]",error);setFailed(true);}).finally(()=>setBusy(false));}}>
    <label className="stat-form__wide">{t("stats.privateNotes.title")}<textarea rows={3} value={draft} maxLength={Math.max(MAX_NOTE_CHARS,draft.length)} onChange={event=>setDraft(event.target.value)} disabled={busy}/></label>
    {failed||signature!==baseline?<p role="alert">{t("stats.privateNotes.saveError")}</p>:null}
    <div className="stat-form__actions"><button type="submit" disabled={busy||blocked||signature!==baseline||draft.length>MAX_NOTE_CHARS}>{t("ui.enregistrer")}</button><button type="button" disabled={busy} onClick={()=>{setDraft(null);setFailed(false);}}>{t("ui.annuler")}</button></div>
  </form>:null}
 </section>;
}
