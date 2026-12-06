import type {ReactNode} from "react";
import {ModalDialog} from "../../../../shared/components/ModalDialog";
type ModalProps={isOpen:boolean;title?:string;children:ReactNode;onClose:()=>void;footer?:ReactNode};
export default function Modal({isOpen,title,children,onClose,footer}:ModalProps){
 if(!isOpen)return null;
 return <ModalDialog label={title} onClose={onClose} dismissOnBackdrop>
  {title?<header className="tgm-dialog__header"><h2>{title}</h2></header>:null}
  <div className="tgm-dialog__body">{children}</div>
  {footer?<footer className="tgm-dialog__footer">{footer}</footer>:null}
 </ModalDialog>;
}
