import OBR from "@owlbear-rodeo/sdk";
import {createActionPopoverSizer} from "./popoverSize";
export type ObrActionContext = { source: "popover" | "local" };
export const resizeActionPopover=createActionPopoverSizer({
 setWidth:width=>OBR.action.setWidth(width),
 setHeight:height=>OBR.action.setHeight(height),
});
