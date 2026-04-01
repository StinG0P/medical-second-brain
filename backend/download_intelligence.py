import os
import hashlib
from typing import List, Dict, Any

MANAGED_FOLDERS = ["organized", "archives", "backup", "Medical Brain"]
PROTECTED_FOLDERS = ["Windows", "Program Files", "Program Files (x86)", "$Recycle.Bin", "System Volume Information", "AppData"]

def _calculate_total_scan_size(path: str) -> int:
    total_size = 0
    try:
        for dirpath, dirnames, filenames in os.walk(path):
            dirnames[:] = [d for d in dirnames if d not in MANAGED_FOLDERS and d not in PROTECTED_FOLDERS and not d.startswith('.')]
            
            for f in filenames:
                fp = os.path.join(dirpath, f)
                if not os.path.islink(fp):
                    try:
                        total_size += os.path.getsize(fp)
                    except OSError:
                        pass
    except Exception as e:
        print(f"Error calculating size: {e}")
    return total_size

def analyze_downloads(path: str) -> Dict[str, Any]:
    file_stats = []
    total_size = 0
    
    if not os.path.exists(path):
        return {"error": f"Path does not exist: {path}"}
    
    try:
        for dirpath, dirnames, filenames in os.walk(path):
            dirnames[:] = [d for d in dirnames if d not in MANAGED_FOLDERS and d not in PROTECTED_FOLDERS and not d.startswith('.')]
            
            for f in filenames:
                fp = os.path.join(dirpath, f)
                if not os.path.islink(fp):
                    try:
                        size = os.path.getsize(fp)
                        total_size += size
                        file_stats.append({
                            "name": f,
                            "path": fp,
                            "size": size,
                            "type": os.path.splitext(f)[1].lower()
                        })
                    except OSError:
                        pass
                        
    except Exception as e:
        return {"error": str(e)}

    return {
        "total_size_bytes": total_size,
        "file_count": len(file_stats),
        "files_summary": f"Scanned {len(file_stats)} files",
    }

def detect_large_files(path: str, size_threshold_mb: int = 100) -> List[Dict[str, Any]]:
    large_files = []
    threshold_bytes = size_threshold_mb * 1024 * 1024
    
    if not os.path.exists(path):
        return [{"error": f"Path does not exist: {path}"}]

    try:
        for dirpath, dirnames, filenames in os.walk(path):
            dirnames[:] = [d for d in dirnames if d not in MANAGED_FOLDERS and d not in PROTECTED_FOLDERS and not d.startswith('.')]
            
            for f in filenames:
                fp = os.path.join(dirpath, f)
                if not os.path.islink(fp):
                    try:
                        size = os.path.getsize(fp)
                        if size > threshold_bytes:
                            large_files.append({
                                "name": f,
                                "path": fp,
                                "size": size,
                                "size_mb": round(size / (1024 * 1024), 2)
                            })
                    except OSError:
                        pass
    except Exception as e:
        print(f"Error detecting large files: {e}")
        
    large_files.sort(key=lambda x: x['size'], reverse=True)
    return large_files

def detect_duplicate_files(path: str) -> List[Dict[str, Any]]:
    possible_duplicates = {}
    duplicates = []
    
    if not os.path.exists(path):
        return [{"error": f"Path does not exist: {path}"}]

    try:
        for dirpath, dirnames, filenames in os.walk(path):
            dirnames[:] = [d for d in dirnames if d not in MANAGED_FOLDERS and d not in PROTECTED_FOLDERS and not d.startswith('.')]
            
            for f in filenames:
                fp = os.path.join(dirpath, f)
                if not os.path.islink(fp):
                    try:
                        size = os.path.getsize(fp)
                        if size > 0:
                            with open(fp, "rb") as file_obj:
                                chunk = file_obj.read(1024)
                                file_hash = hashlib.md5(chunk).hexdigest()
                            
                            key = (size, file_hash)
                            if key not in possible_duplicates:
                                possible_duplicates[key] = []
                            possible_duplicates[key].append(fp)
                    except OSError:
                        continue

        for key, paths in possible_duplicates.items():
            if len(paths) > 1:
                duplicates.append({
                    "size": key[0],
                    "count": len(paths),
                    "files": paths
                })
                
    except Exception as e:
        print(f"Error detecting duplicates: {e}")
        
    return duplicates
