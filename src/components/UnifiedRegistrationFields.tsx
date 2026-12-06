import type { ChangeEvent } from 'react';
interface UnifiedRegistrationFieldsProps {
 name:string; onNameChange:(value:string)=>void; nameId:string; nameLabel:string; namePlaceholder:string;
 phone:string; onPhoneChange:(value:string)=>void; phoneId:string; phoneLabel:string; phonePlaceholder:string;
 extraPhonesText:string; onExtraPhonesChange:(value:string)=>void; extraPhonesId:string;
 nameRequired?:boolean; phoneRequired?:boolean; inputClassName:string; phoneClassName?:string; textareaClassName:string; labelClassName:string; containerClassName?:string;
}
export function UnifiedRegistrationFields({name,onNameChange,nameId,nameLabel,namePlaceholder,phone,onPhoneChange,phoneId,phoneLabel,phonePlaceholder,extraPhonesText,onExtraPhonesChange,extraPhonesId,nameRequired=true,phoneRequired=true,inputClassName,phoneClassName,textareaClassName,labelClassName,containerClassName='space-y-3'}:UnifiedRegistrationFieldsProps){
 return <div className={containerClassName}>
  <div><label htmlFor={nameId} className={labelClassName}>{nameLabel}</label><input id={nameId} type="text" required={nameRequired} value={name} onChange={(event:ChangeEvent<HTMLInputElement>)=>onNameChange(event.target.value)} placeholder={namePlaceholder} className={inputClassName}/></div>
  <div><label htmlFor={phoneId} className={labelClassName}>{phoneLabel}</label><input id={phoneId} type="tel" required={phoneRequired} value={phone} onChange={(event:ChangeEvent<HTMLInputElement>)=>onPhoneChange(event.target.value)} placeholder={phonePlaceholder} className={phoneClassName||inputClassName}/></div>
  <div><label htmlFor={extraPhonesId} className={labelClassName}>অতিরিক্ত মোবাইল নম্বর (প্রধান নম্বরসহ সর্বমোট ৫টি)</label><textarea id={extraPhonesId} rows={2} value={extraPhonesText} onChange={(event:ChangeEvent<HTMLTextAreaElement>)=>onExtraPhonesChange(event.target.value)} placeholder="০১৮XXXXXXXX, ০১৯XXXXXXXX" className={textareaClassName}/><p className="text-[11px] text-[#8BB3A3]">কমা বা নতুন লাইনে আলাদা করুন। সর্বোচ্চ ৫টি নম্বর সংরক্ষণ হবে।</p></div>
 </div>;
}
