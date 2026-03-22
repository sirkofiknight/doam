// Supabase Configuration
const supabaseUrl = 'https://abdztxylzhxwacoeizjn.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiZHp0eHlsemh4d2Fjb2VpempuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMTA0MDMsImV4cCI6MjA4OTc4NjQwM30.ZRwlIgXqqHh_9ishyyVJ-Y8i_h3mKdIGL1CvRcXGbBc';

let supabaseClient = null;

if (supabaseUrl !== 'YOUR_SUPABASE_URL') {
    // Supabase library is loaded in index.html
    supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);
    console.log("Supabase initialized with user credentials");
} else {
    console.warn("Supabase config not provided. Running in offline-only mode.");
}
