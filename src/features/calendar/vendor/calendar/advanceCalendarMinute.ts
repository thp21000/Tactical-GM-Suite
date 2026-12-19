import {addMinutes} from "./dateEngine";
import {getTriggeredEventsBetween,getCompletedEventsBetween,getReminderEventsBetween,applyEventCompletionActions} from "./eventsLogic";
import {getNewlyTriggeredMoonEventsBetween,applyMoonEventTriggerActions,getTriggeredMoonEventsAtTime} from "./moonEventsLogic";
import {generateWeatherForEventConditions,getCurrentlyMatchingWeatherEvents,updateWeatherEventLifecycles} from "./weatherEventsLogic";
import {cleanManualPublicationsForActiveEvents} from "./eventPublicationLogic";
import {createNotificationsFromTriggers,createReminderNotifications} from "./notifications";
import type {CalendarProject} from "../domain/types";
// Same progression operations as the Today view's positive time action.
// Every automatic tick is a whole calendar minute, including midnight.
export function advanceCalendarMinute(project:CalendarProject){
 const previousTime=project.currentTime,nextTime=addMinutes(previousTime,1);
 const triggered=getTriggeredEventsBetween(project,previousTime,nextTime);
 const weather=updateWeatherEventLifecycles(project,previousTime,nextTime);
 const moon=getNewlyTriggeredMoonEventsBetween(project,previousTime,nextTime);
 const completed=getCompletedEventsBetween(project,previousTime,nextTime);
 const reminders=getReminderEventsBetween(project,previousTime,nextTime);
 const updated=applyMoonEventTriggerActions(applyEventCompletionActions(weather.project,completed),moon,nextTime.absoluteDay);
 const conditions=generateWeatherForEventConditions(updated,nextTime);
 const weatherIds=conditions?getCurrentlyMatchingWeatherEvents(updated,conditions,nextTime).map(event=>event.id):[];
 const moonIds=getTriggeredMoonEventsAtTime(updated,nextTime).map(event=>event.id);
 return {project:cleanManualPublicationsForActiveEvents(updated,weatherIds,moonIds),notifications:[...createNotificationsFromTriggers(triggered,[],[],nextTime),...createReminderNotifications(reminders,nextTime)]};
}
