(() => {
 const button = document.getElementById('accountButton');
 const dialog = document.getElementById('accountDialog');
 const form = dialog.querySelector('form');
 const title = dialog.querySelector('h2');
 const status = dialog.querySelector('[role=status]');
 const email = form.elements.email, password = form.elements.password, code = form.elements.code;
 const primary = form.querySelector('[type=submit]');
 const passwordToggle = dialog.querySelector('[data-password-toggle]');
 const navigation = [...dialog.querySelectorAll('[data-go]')];
 const modes = {
  login:['Anmelden','Anmelden','Melde dich mit deiner E-Mail-Adresse an.'],
  signup:['Konto erstellen','Konto erstellen','Bestätige deine E-Mail-Adresse über den Link in deinem Postfach.'],
  recover:['Passwort vergessen','E-Mail anfordern','Gib die E-Mail-Adresse ein, mit der du dich registriert hast.'],
  sent:['Postfach prüfen','',''],
  verify:['E-Mail-Code eingeben','Code prüfen','Gib deine E-Mail-Adresse und den Einmalcode aus der E-Mail ein.'],
  reset:['Neues Passwort wählen','Passwort speichern','Wähle ein Passwort mit mindestens zwölf Zeichen.'],
  account:['Mein Konto','Abmelden','']
 };
 let mode='login', user=null, busy=false, client, recoveryUserId=null;
 const canReset=()=>!!user?.id&&recoveryUserId===user.id;
 function revealPassword(reveal){
  password.type=reveal?'text':'password';
  passwordToggle.textContent=reveal?'Verbergen':'Anzeigen';
  passwordToggle.setAttribute('aria-pressed',String(reveal));
 }
 function setStatus(message,error=false){
  status.textContent=message;
  status.classList.toggle('account-error',error);
 }
 function setBusy(value){
  busy=value;
  for(const field of [email,password,code])field.readOnly=busy;
  for(const control of [primary,passwordToggle,...navigation])control.disabled=busy;
 }
 function show(modeName,message=''){
  mode=modeName;
  const [heading,label,description]=modes[mode];
  title.textContent=heading; primary.textContent=label;
  dialog.querySelector('[data-description]').textContent=description;
  primary.hidden=mode==='sent';
  setStatus(message);
  for(const [field,visible] of [[email,['login','signup','recover','verify'].includes(mode)],
    [password,['login','signup','reset'].includes(mode)],[code,mode==='verify']]){
   field.disabled=!visible;field.closest('label').hidden=!visible;
  }
  password.value='';code.value='';revealPassword(false);
  password.autocomplete=mode==='login'?'current-password':'new-password';
  password.minLength=mode==='login'?1:12;
  dialog.querySelectorAll('[data-modes]').forEach(el=>el.hidden=!el.dataset.modes.split(' ').includes(mode));
  dialog.querySelector('[data-identity]').textContent=mode==='account'?user?.email||'':'';
 }
 function open(){if(!dialog.open)dialog.showModal()}
 function setUser(next){user=next;button.textContent=user?'Mein Konto':'Anmelden';}
 button.onclick=()=>{if(!dialog.open&&!busy)show(canReset()?'reset':user?'account':'login');open()};
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{password.value='';code.value='';revealPassword(false)});
 passwordToggle.onclick=()=>revealPassword(password.type==='password');
 navigation.forEach(el=>el.onclick=()=>{
  if(busy)return;
  show(el.dataset.go);
  (email.disabled?dialog.querySelector('[data-close]'):email).focus();
 });

 const page=new URL(location.href);
 const fromCodeLink=page.searchParams.get('account')==='recovery';
 const fragment=new URLSearchParams(page.hash.slice(1));
 const invalidFragment=fragment.get('error_code')==='otp_expired';
 const invalidQuery=page.searchParams.get('error_code')==='otp_expired';
 if(fromCodeLink||invalidFragment||invalidQuery){
  if(fromCodeLink)page.searchParams.delete('account');
  if(invalidFragment)page.hash='';
  if(invalidQuery){
   for(const key of ['error','error_code','error_description','sb'])page.searchParams.delete(key);
  }
  history.replaceState(history.state,'',page.href);
  if(invalidFragment||invalidQuery){
   show('recover','Der Link ist ungültig oder abgelaufen. Fordere eine neue E-Mail an.');
  }else{
   show('verify');
  }
  open();
 }

 function failure(error,action){
  if(error.status===429)return 'Zu viele Versuche. Bitte warte einen Moment.';
  if(error.code==='weak_password')return 'Wähle ein stärkeres Passwort mit mindestens zwölf Zeichen.';
  if(error.code==='email_not_confirmed')return 'Bitte bestätige zuerst deine E-Mail-Adresse.';
  if(error.code==='email_address_not_authorized')return 'Der Kontodienst kann gerade keine E-Mail an diese Adresse senden.';
  if(error.code==='signup_disabled')return 'Neue Konten sind gerade nicht verfügbar.';
  if(action==='verify'){
   if(error.code==='otp_expired'||error.status===400||error.status===403){
    code.value='';
    return 'Der Code ist ungültig oder abgelaufen. Fordere bei Bedarf eine neue E-Mail an.';
   }
   return 'Der Code konnte gerade nicht geprüft werden. Bitte versuche es erneut.';
  }
  if(action==='login'&&(error.code==='invalid_credentials'||error.status===400))return 'E-Mail-Adresse oder Passwort ist falsch.';
  return 'Der Kontodienst konnte die Anfrage gerade nicht abschließen. Bitte versuche es erneut.';
 }
 async function init(){
  const {createClient}=window.supabase;
  const {url,publishableKey}=window.CARPARTS_SUPABASE_CONFIG;
  client=createClient(url,publishableKey,{
   auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'carparts-account-v1'}
  });
  client.auth.onAuthStateChange((event,session)=>{
   setUser(session?.user||null);
   if(recoveryUserId!==user?.id)recoveryUserId=null;
   if(event==='PASSWORD_RECOVERY'&&user?.id){
    recoveryUserId=user.id;
    show('reset');
    open();
   }else if(!busy&&dialog.open){
    if(user&&mode==='login')show('account');
    if(!canReset()&&mode==='reset')show('recover','Fordere eine E-Mail an, um ein neues Passwort zu wählen.');
    if(!user&&mode==='account')show('login');
   }
  });
  return client;
 }
 let ready=init().catch(()=>null);
 form.onsubmit=async event=>{
  event.preventDefault();if(busy||mode==='sent')return;
  const action=mode;
  const address=email.value.trim(),secret=password.value,token=code.value.trim();
  setBusy(true);setStatus('Bitte warten …');
  try{
   if(!await ready){ready=init().catch(()=>null);if(!await ready)throw Error('Der Kontodienst ist nicht erreichbar.')}
   const redirect=new URL('./',location.href).href;
   if(action==='login'){
    const {data,error}=await client.auth.signInWithPassword({email:address,password:secret});
    if(error)throw error;
    setUser(data.user);show('account','Du bist auf diesem Gerät angemeldet.');
    const notify=()=>client.functions.invoke('login-notification',{body:{}});
    void Promise.resolve().then(notify).catch(()=>{});
   }else if(action==='signup'){
    const {data,error}=await client.auth.signUp({email:address,password:secret,options:{emailRedirectTo:redirect}});
    if(error)throw error;
    if(data.session){setUser(data.user);show('account','Dein Konto ist bereit.')}
    else show('login','Öffne die Bestätigungsmail. Melde dich anschließend hier an.');
   }else if(action==='recover'){
    const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:redirect});
    if(error)throw error;
    show('sent','Wenn zu dieser Adresse ein Konto besteht, erhältst du eine E-Mail. Öffne den Link darin. Enthält die E-Mail einen Einmalcode, kannst du ihn hier eingeben.');
   }else if(action==='verify'){
    const {data,error}=await client.auth.verifyOtp({email:address,token,type:'recovery'});
    if(error)throw error;
    if(!data?.session?.user?.id)throw Error('Keine bestätigte Sitzung.');
    setUser(data.session.user);recoveryUserId=user.id;
    show('reset');
   }else if(action==='reset'){
    if(!canReset()){
     show('recover','Fordere eine E-Mail an, um ein neues Passwort zu wählen.');
     return;
    }
    const {error}=await client.auth.updateUser({password:secret});if(error)throw error;
    recoveryUserId=null;
    show('account','Dein neues Passwort wurde gespeichert.');
   }else{
    const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;
    setUser(null);recoveryUserId=null;email.value='';show('login','Du bist auf diesem Gerät abgemeldet.');
   }
  }catch(e){if(mode===action)setStatus(failure(e||{},action),true)}
  finally{
   setBusy(false);
   if(dialog.open&&mode!==action){
    const target=[code,email,password].find(field=>!field.disabled)||dialog.querySelector('[data-close]');
    target.focus();
   }
  }
 };
 if(!dialog.open)show('login');
})();
