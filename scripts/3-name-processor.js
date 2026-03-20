const XLSX = require('xlsx');
const fs = require('fs');

// Advanced name processing tool for WhatsApp contacts
class NameProcessor {
  constructor() {
    // Arabic name patterns and common Arabic first names
    this.arabicNamePatterns = [
      /^[أ-ي\s]+$/, // Only Arabic letters and spaces
      /\b(محمد|أحمد|عبدالله|عبدالرحمن|خالد|سعد|عمر|علي|حسن|حسين|إبراهيم|إسماعيل|يوسف|موسى|عيسى|آدم|نوح|داود|سليمان|أيوب|يونس|يعقوب|يحيى|زكريا|هارون|شعيب|لوط|صالح|هود|إدريس|ذو الكفل)\b/i,
      /\b(فاطمة|خديجة|عائشة|مريم|سارة|هاجر|رقيه|زينب|أسماء|صفية|جويرية|ميمونة|سودة|حفصة|أم سلمة|أم حبيبة|أم المؤمنين)\b/i,
      /\b(عبد|أبو|أم|بن|بنت)\s+[أ-ي]/i // Common Arabic name prefixes
    ];
    
    // Non-Arabic indicators to filter out
    this.nonArabicPatterns = [
      /^[a-zA-Z\s]+$/, // Only Latin letters
      /\b(john|mary|david|sarah|michael|james|robert|jennifer|linda|william|richard|patricia|elizabeth|joseph|thomas|charles|christopher|daniel|matthew|anthony|mark|steven|paul|kevin|brian|george|edward|ronald|timothy|jason|jeffrey|ryan|jacob|gary|nicholas|eric|jonathan|stephen|larry|justin|scott|brandon|benjamin|gregory|samuel|frank|raymond|alex|patrick|jack|dennis|jerry|adam|henry|walter|peter|harold|douglas|ethan|carl|tyler|nathan|keith)\b/i,
      /\d/, // Contains numbers
      /[^\u0600-\u06FF\s\-\']/, // Contains non-Arabic special characters
    ];
  }

  // Check if a name is primarily Arabic
  isArabicName(name) {
    if (!name || typeof name !== 'string') return false;
    
    const cleanName = name.trim();
    
    // Check if it matches Arabic patterns
    const isArabic = this.arabicNamePatterns.some(pattern => pattern.test(cleanName));
    
    // Check if it has non-Arabic indicators
    const hasNonArabic = this.nonArabicPatterns.some(pattern => pattern.test(cleanName));
    
    return isArabic && !hasNonArabic;
  }

  // Extract first name from full name
  extractFirstName(fullName) {
    if (!fullName || typeof fullName !== 'string') return '';
    
    const cleanName = fullName.trim();
    
    // Handle common Arabic name patterns
    // Remove common prefixes like "أبو", "أم", "ال", etc.
    const nameWithoutPrefix = cleanName.replace(/^(أبو|أم|ال|الدكتور|الشيخ|السيد|السيدة)\s+/i, '');
    
    // Split by spaces and get the first meaningful part
    const parts = nameWithoutPrefix.split(/\s+/);
    
    // Return the first part that's not empty
    return parts[0] || '';
  }

  // Process name based on conditions
  processName(fullName, options = {}) {
    const {
      extractFirst = true,
      arabicOnly = false,
      maxLength = null,
      removeTitles = true,
      capitalize = false
    } = options;

    if (!fullName || typeof fullName !== 'string') return '';

    let processedName = fullName.trim();

    // Remove titles if requested
    if (removeTitles) {
      processedName = processedName.replace(/^(د\.|دكتور|شيخ|سيد|سيدة|أستاذ|أستاذة|مهندس|محام|دكتوراه)\s+/i, '');
    }

    // Check Arabic-only condition
    if (arabicOnly && !this.isArabicName(processedName)) {
      return '';
    }

    // Extract first name if requested
    if (extractFirst) {
      processedName = this.extractFirstName(processedName);
    }

    // Apply length limit if specified
    if (maxLength && processedName.length > maxLength) {
      processedName = processedName.substring(0, maxLength);
    }

    // Capitalize if requested (for Arabic, this means proper formatting)
    if (capitalize && processedName) {
      // For Arabic, we'll just ensure proper spacing
      processedName = processedName.replace(/\s+/g, ' ').trim();
    }

    return processedName;
  }

  // Process all contacts in Excel file
  processContactsFile(inputFile, outputFile, options = {}) {
    try {
      console.log(`Reading contacts from: ${inputFile}`);
      
      if (!fs.existsSync(inputFile)) {
        throw new Error(`Input file not found: ${inputFile}`);
      }

      const wb = XLSX.readFile(inputFile);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws);

      console.log(`Processing ${rows.length} contacts...`);

      let processedCount = 0;
      let skippedCount = 0;

      const processedRows = rows.map((row, index) => {
        const originalName = row.name || '';
        const existingCustomName = row.custom_name || '';

        // Skip if custom_name already exists
        if (existingCustomName.trim()) {
          console.log(`${index + 1}: SKIPPED - Custom name already exists: "${existingCustomName}"`);
          skippedCount++;
          return row;
        }

        // Process the name
        const processedName = this.processName(originalName, options);

        if (processedName) {
          row.custom_name = processedName;
          console.log(`${index + 1}: "${originalName}" → "${processedName}"`);
          processedCount++;
        } else {
          console.log(`${index + 1}: REJECTED - "${originalName}" (doesn't meet conditions)`);
          skippedCount++;
        }

        return row;
      });

      // Save processed contacts
      const newWs = XLSX.utils.json_to_sheet(processedRows);
      
      // Copy column widths from original
      if (ws['!cols']) {
        newWs['!cols'] = ws['!cols'];
      }

      const newWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(newWb, newWs, "Contacts");
      XLSX.writeFile(newWb, outputFile);

      console.log(`\n✅ Processing complete!`);
      console.log(`📊 Results:`);
      console.log(`   - Total contacts: ${rows.length}`);
      console.log(`   - Processed: ${processedCount}`);
      console.log(`   - Skipped: ${skippedCount}`);
      console.log(`📁 Saved to: ${outputFile}`);

      return { processed: processedCount, skipped: skippedCount, total: rows.length };

    } catch (error) {
      console.error('❌ Error processing contacts:', error.message);
      throw error;
    }
  }

  // Demo function to test name processing
  demo() {
    console.log('🧪 Name Processing Demo\n');
    
    const testNames = [
      'محمد أحمد علي',
      'فاطمة بنت محمد',
      'أبو عبد الرحمن',
      'دكتور خالد العتيبي',
      'John Smith',
      'Mary Johnson',
      'عبدالله بن عمر',
      'سارة محمد أحمد',
      'الشيخ محمد بن عبدالله',
      'مهندس أحمد خالد'
    ];

    console.log('1. Extract first name only:');
    testNames.forEach(name => {
      const result = this.processName(name, { extractFirst: true });
      console.log(`   "${name}" → "${result}"`);
    });

    console.log('\n2. Arabic names only:');
    testNames.forEach(name => {
      const result = this.processName(name, { extractFirst: true, arabicOnly: true });
      console.log(`   "${name}" → "${result}"`);
    });

    console.log('\n3. Arabic first names only, max 8 characters:');
    testNames.forEach(name => {
      const result = this.processName(name, { extractFirst: true, arabicOnly: true, maxLength: 8 });
      console.log(`   "${name}" → "${result}"`);
    });
  }
}

// CLI usage
if (require.main === module) {
  const processor = new NameProcessor();
  
  // Check for demo mode
  if (process.argv.includes('--demo')) {
    processor.demo();
    process.exit(0);
  }

  // Default processing options
  const options = {
    extractFirst: true,      // Extract first name only
    arabicOnly: true,       // Only process Arabic names
    maxLength: null,         // No length limit
    removeTitles: true,      // Remove titles like "دكتور", "شيخ"
    capitalize: false        // Don't capitalize (Arabic doesn't need it)
  };

  const inputFile = 'contacts.xlsx';
  const outputFile = 'contacts_processed.xlsx';

  console.log('🔧 Advanced Name Processor for WhatsApp Contacts');
  console.log('📋 Options:');
  console.log(`   - Extract first name: ${options.extractFirst}`);
  console.log(`   - Arabic names only: ${options.arabicOnly}`);
  console.log(`   - Remove titles: ${options.removeTitles}`);
  console.log(`   - Max length: ${options.maxLength || 'unlimited'}`);
  console.log('');

  processor.processContactsFile(inputFile, outputFile, options);
}

module.exports = NameProcessor;
