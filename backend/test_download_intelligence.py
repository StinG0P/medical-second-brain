import unittest
import os
import shutil
import tempfile
import sys

# Add backend to path so we can import download_intelligence
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from download_intelligence import analyze_downloads, detect_large_files, detect_duplicate_files, MANAGED_FOLDERS

class TestDownloadIntelligence(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        
        # Create some files
        with open(os.path.join(self.test_dir, "small.txt"), "w") as f:
            f.write("small content")
            
        with open(os.path.join(self.test_dir, "large.txt"), "wb") as f:
            f.write(b"0" * (1024 * 1024 * 2)) # 2MB
            
        # Create duplicate
        with open(os.path.join(self.test_dir, "duplicate.txt"), "wb") as f:
            f.write(b"0" * (1024 * 1024 * 2)) # 2MB
            
        # Create managed folder
        managed_dir = os.path.join(self.test_dir, MANAGED_FOLDERS[0])
        os.makedirs(managed_dir)
        with open(os.path.join(managed_dir, "ignored.txt"), "w") as f:
            f.write("should be ignored")

    def tearDown(self):
        shutil.rmtree(self.test_dir)

    def test_analyze_downloads(self):
        result = analyze_downloads(self.test_dir)
        # Should count small.txt, large.txt, duplicate.txt (3 files)
        # ignored.txt in managed folder should be skipped
        self.assertEqual(result["file_count"], 3)
        self.assertNotIn("error", result)

    def test_detect_large_files(self):
        # Threshold 1MB
        result = detect_large_files(self.test_dir, size_threshold_mb=1)
        self.assertEqual(len(result), 2) # large.txt and duplicate.txt
        names = [r["name"] for r in result]
        self.assertIn("large.txt", names)
        self.assertIn("duplicate.txt", names)
        self.assertNotIn("small.txt", names)

    def test_detect_duplicate_files(self):
        result = detect_duplicate_files(self.test_dir)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["count"], 2)

if __name__ == "__main__":
    unittest.main()
