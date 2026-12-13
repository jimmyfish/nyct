// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.get(1).map(String::as_str) == Some("--dump-mock") {
        let repo = args.get(2).map(String::as_str).unwrap_or(".");
        match nyct_lib::dump_mock(repo) {
            Ok(json) => println!("window.NYCT_MOCK = {json};"),
            Err(e) => { eprintln!("{e}"); std::process::exit(1) }
        }
        return;
    }
    nyct_lib::run()
}
