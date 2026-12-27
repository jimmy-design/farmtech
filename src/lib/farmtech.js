import {supabase, checked} from './supabase';

const date = value => value ? new Date(`${value.slice(0,10)}T12:00:00`).toLocaleDateString('en-KE', {day:'2-digit',month:'short',year:'numeric'}) : 'Pending review';
export const productId = name => name && name !== 'Help me choose' ? name.toLowerCase().replaceAll(' ','-') : null;
const terms = value => value === '30 days' ? 30 : value === '60 days' ? 60 : value === '90 days' ? 90 : null;

export async function loadWorkspace(userId) {
  const [profile,businesses,applications,products,partners,repayments,transactions,notifications,tickets,documents] = await Promise.all([
    checked(supabase.from('profiles').select('*').eq('id',userId).single()),
    checked(supabase.from('businesses').select('*').order('created_at')),
    checked(supabase.from('applications').select('*,products(name),businesses(name),facilities(*)').order('created_at',{ascending:false})),
    checked(supabase.from('products').select('*').eq('active',true).order('sort_order')),
    checked(supabase.from('partners').select('*').order('name')),
    checked(supabase.from('repayments').select('*,businesses(name)').order('created_at',{ascending:false})),
    checked(supabase.from('transactions').select('*,facilities(application_id),businesses(name)').order('created_at',{ascending:false})),
    checked(supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(30)),
    checked(supabase.from('support_tickets').select('*').order('created_at',{ascending:false})),
    checked(supabase.from('documents').select('*').order('created_at',{ascending:false})),
  ]);
  const rows = applications.map(a => {
    const f = Array.isArray(a.facilities) ? a.facilities[0] : a.facilities;
    return {id:a.reference, applicationId:a.id, facilityId:f?.id, businessId:a.business_id,
      name:a.purpose, partner:a.partner_name || a.businesses?.name || '', businessName:a.businesses?.name,
      type:a.products?.name || 'Help me choose', productId:a.product_id, termDays:a.term_days,
      amount:Number(a.amount), outstanding:Number(f?.outstanding || 0),
      date:date(f?.due_date), dueDate:f?.due_date,
      status:a.status === 'rejected' ? 'Rejected' : a.status === 'pending' ? 'Pending' : f?.status === 'repaid' ? 'Repaid' : 'Active',
      details:a.details, reviewNote:a.review_note,
    };
  });
  const ledger = transactions.map(t => ({id:t.id, name:t.kind === 'repayment' ? 'Confirmed repayment' : 'Facility opened',
    partner:t.businesses?.name || '',type:t.kind === 'repayment' ? 'Repayment' : 'Financing',amount:Number(t.amount),
    date:date(t.created_at),status:'Recorded',facilityId:t.facility_id}));
  return {profile,businesses,rows,products,partners,repayments,ledger,notifications,tickets,documents};
}

export async function submitApplication(values, detailed = false) {
  if (detailed) {
    await checked(supabase.rpc('save_business',{payload:{full_name:values.contactName,name:values.business,email:values.email,
      phone:values.phone,structure:values.businessStructure,sector:values.sector,county:values.county,location:values.location,
      registration_status:values.registrationStatus,time_in_business:values.timeInBusiness,monthly_turnover:Number(values.monthlyTurnover)}}));
  }
  return checked(supabase.rpc('submit_application',{payload:{product_id:productId(values.product),
    amount:Number(detailed ? values.amountRequested : values.amount),purpose:values.purpose,
    partner_name:values.tradingPartner || values.partner || '',term_days:terms(values.preferredTerm || values.term),
    authorized:detailed ? values.authorized === 'on' : true,
    details:detailed ? {...values,authorized:true} : {},
  }}));
}
export const reviewApplication = (row,approve,product,note='',term=null) => checked(supabase.rpc('review_application',{
  target:row.applicationId,approve,selected_product:product || row.productId,note,selected_term:term?Number(term):null,
}));
export const saveBusiness = payload => checked(supabase.rpc('save_business',{payload}));
export const setBusinessLimit = (business,limit,verified) => checked(supabase.rpc('set_business_limit',{
  target:business.id,new_limit:Number(limit),is_verified:verified,
}));
export const submitRepayment = values => checked(supabase.rpc('submit_repayment',{
  target:values.facility,payment_amount:Number(values.amount),reference:values.reference,
}));
export const reviewRepayment = (id,confirm) => checked(supabase.rpc('review_repayment',{target:id,confirm_payment:confirm}));
export const createTicket = values => checked(supabase.rpc('create_support_ticket',{subject:values.subject,message:values.message}));
export const resolveTicket = (id,reply) => checked(supabase.rpc('resolve_support_ticket',{target:id,reply}));
export const markNotificationsRead = () => checked(supabase.rpc('mark_notifications_read'));

export async function uploadDocument(file,business,userId,applicationId=null) {
  if (!file || !['application/pdf','image/jpeg','image/png'].includes(file.type) || file.size>10485760)
    throw new Error('Choose a PDF, JPG, or PNG up to 10 MB.');
  const path = `${userId}/${crypto.randomUUID()}.${file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg'}`;
  await checked(supabase.storage.from('business-documents').upload(path,file,{contentType:file.type,upsert:false}));
  try {
    await checked(supabase.from('documents').insert({business_id:business.id,uploaded_by:userId,
      application_id:applicationId,name:file.name,storage_path:path}));
  } catch (error) {
    await supabase.storage.from('business-documents').remove([path]);
    throw error;
  }
}
export async function openDocument(document) {
  const {signedUrl} = await checked(supabase.storage.from('business-documents').createSignedUrl(document.storage_path,60));
  // Open after the asynchronous request without relying on popup permissions.
  const anchor = window.document.createElement('a');
  anchor.href=signedUrl; anchor.target='_blank'; anchor.rel='noopener noreferrer'; anchor.click();
}
