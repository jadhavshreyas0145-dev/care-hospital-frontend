import sys
p='site/app.html';s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:70],s.count(a)); s=s.replace(a,b)
rep('admin: ["owner", "today", "new", "patients", "ipd", "bills", "enquiries", "team", "setup", "staff", "activity", "marketing"],','admin: ["owner", "today", "new", "patients", "ipd", "bills", "online", "enquiries", "team", "setup", "content", "staff", "activity", "marketing"],')
rep('reception: ["today", "new", "patients", "ipd", "bills", "enquiries", "team"],','reception: ["today", "new", "patients", "ipd", "bills", "online", "enquiries", "team"],')
rep('billing: ["today", "ipd", "bills", "team"],','billing: ["today", "ipd", "bills", "online", "team"],')
rep('marketing: ["marketing", "enquiries", "team"],','marketing: ["marketing", "enquiries", "content", "team"],')
rep('const TITLES = { ipd: "Admitted patients",','const TITLES = { online: "Online desk", content: "Chat & messages", ipd: "Admitted patients",')
rep('owner: viewOwner, enquiries: viewEnquiries, ipd: viewIpd })[view]();','owner: viewOwner, enquiries: viewEnquiries, ipd: viewIpd, online: viewOnline, content: viewContent })[view]();')
v=open('test/views5.js',encoding='utf-8').read()
a='\nasync function viewStaff() {'
assert s.count(a)==1
s=s.replace(a, v+a)
open(p,'w',encoding='utf-8').write(s)
