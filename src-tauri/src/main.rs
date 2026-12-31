<<<<<<< HEAD
// Prevents additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    evoury_desktop_lib::run();
=======
// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    evoury::run();
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
}
