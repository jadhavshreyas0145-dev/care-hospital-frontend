// Connection to the hospital's database (Supabase project "care-hospital").
//   url, key : the project address and its public (anon) key. These two are meant to be public:
//              what anyone can see or do with them is limited by the rules inside the database.
//   chat     : false hides the chat helper (it needs the OpenAI key on the server first)
//   pay      : false hides the "pay online" buttons (the database switch must also be on)
// Never put a secret key, the Razorpay secret or the OpenAI key in this file.
window.CARE_CONFIG = {
  url: "https://gtmjpdbgdnhualnsmeow.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0bWpwZGJnZG5odWFsbnNtZW93Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDkzMjAsImV4cCI6MjExMTY4NTMyMH0.dfFxU6fJ9TbZHbuTBGDoQQPtEZNw8wZ2XI59PQaGqv0",
  chat: true,
  pay: true
};
