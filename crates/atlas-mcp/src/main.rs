use atlas_db::EvouryDb;
use atlas_mcp::handle_jsonrpc;
use clap::Parser;
use std::io::{self, BufRead, Write};
use std::path::PathBuf;

#[derive(Parser)]
#[command(name = "evoury-mcp", version = "2.0.0", about = "Evoury v2.0.0 stdio JSON-RPC 2.0 MCP server")]
struct Args {
    /// Path to the Evoury SQLite catalog database
    #[arg(long, default_value = "evoury.db")]
    db: PathBuf,
}

fn main() -> io::Result<()> {
    let args = Args::parse();
    let db = EvouryDb::open(&args.db)
        .map_err(|e| io::Error::new(io::ErrorKind::Other, e.to_string()))?;

    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    for line in stdin.lock().lines() {
        let raw = line?;
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Ok(req) = serde_json::from_str::<serde_json::Value>(trimmed) else {
            continue;
        };
        if let Some(resp) = handle_jsonrpc(&db, &req) {
            writeln!(out, "{resp}")?;
            out.flush()?;
        }
    }
    Ok(())
}
