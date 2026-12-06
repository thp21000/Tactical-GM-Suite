import {App as CalendarApp} from "./vendor/App";
import "./calendarWorkspace.css";
export default function CalendarPage({modalView=null}:{modalView?:string|null}){
 return modalView?<CalendarModal mode={modalView}/>:<div className="calendar-workspace"><CalendarApp/></div>;
}
function CalendarModal({mode}:{mode:string}){
 return <div className="calendar-workspace calendar-workspace--modal"><CalendarApp modalView={mode}/></div>;
}
