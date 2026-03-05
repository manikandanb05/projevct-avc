// Supabase Configuration
// REPLACE these values with your actual Supabase Project URL and Anon Key
const SUPABASE_URL = 'https://gucvhpwmwncnxfzyqscj.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd1Y3ZocHdtd25jbnhmenlxc2NqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4ODI1OTgsImV4cCI6MjA4NjQ1ODU5OH0.Xi4uXJ0LHrdtQORi4h9g6244-tzwcYXaxkun5rOLIfk';

// Initialize Supabase Client
// Access the factory from the global window object (loaded via CDN)
const { createClient } = window.supabase;

// Create the client instance
const supabaseInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Assign the client instance globally as 'supabase'.
// This ensures other scripts (auth.js, dashboard.js) find the client.
window.supabase = supabaseInstance;

console.log('Supabase Client Initialized');
