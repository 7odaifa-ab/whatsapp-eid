const XLSX = require('xlsx');
const fs = require('fs');

class AdvancedNameProcessor {
  constructor(configFile = 'name-config.json') {
    this.config = this.loadConfig(configFile);
    this.setupPatterns();
  }

  loadConfig(configFile) {
    try {
      if (fs.existsSync(configFile)) {
        const configData = fs.readFileSync(configFile, 'utf8');
        return JSON.parse(configData);
      } else {
        console.log(`⚠️  Config file ${configFile} not found, using defaults`);
        return this.getDefaultConfig();
      }
    } catch (error) {
      console.error(`❌ Error loading config: ${error.message}`);
      return this.getDefaultConfig();
    }
  }

  getDefaultConfig() {
    return {
      processing_options: {
        extractFirst: true,
        arabicOnly: true,
        maxLength: null,
        removeTitles: true,
        capitalize: false
      },
      arabic_patterns: [
        "^[أ-ي\\s]+$",
        "\\b(محمد|أحمد|عبدالله|عبدالرحمن|خالد|سعد|عمر|علي|حسن|حسين|إبراهيم|إسماعيل|يوسف|موسى|عيسى|آدم|نوح|داود|سليمان|أيوب|يونس|يعقوب|يحيى|زكريا|هارون|شعيب|لوط|صالح|هود|إدريس|ذو الكفل)\\b",
        "\\b(فاطمة|خديجة|عائشة|مريم|سارة|هاجر|رقيه|زينب|أسماء|صفية|جويرية|ميمونة|سودة|حفصة|أم سلمة|أم حبيبة|أم المؤمنين)\\b",
        "\\b(عبد|أبو|أم|بن|بنت)\\s+[أ-ي]"
      ],
      non_arabic_patterns: [
        "^[a-zA-Z\\s]+$",
        "\\b(john|mary|david|sarah|michael|james|robert|jennifer|linda|william|richard|patricia|elizabeth|joseph|thomas|charles|christopher|daniel|matthew|anthony|mark|steven|paul|kevin|brian|george|edward|ronald|timothy|jason|jeffrey|ryan|jacob|gary|nicholas|eric|jonathan|stephen|larry|justin|scott|brandon|benjamin|gregory|samuel|frank|raymond|alex|patrick|jack|dennis|jerry|adam|henry|walter|peter|harold|douglas|ethan|carl|tyler|nathan|keith)\\b",
        "\\d",
        "[^\\u0600-\\u06FF\\s\\-\\']"
      ],
      titles_to_remove: [
        "د\\.",
        "دكتور",
        "شيخ",
        "سيد",
        "سيدة",
        "أستاذ",
        "أستاذة",
        "مهندس",
        "محام",
        "دكتوراه",
        "أبو",
        "أم",
        "ال"
      ],
      file_settings: {
        input_file: "contacts.xlsx",
        output_file: "contacts_processed.xlsx"
      }
    };
  }

  setupPatterns() {
    // Convert string patterns to RegExp objects
    this.arabicPatterns = this.config.arabic_patterns.map(pattern => new RegExp(pattern, 'i'));
    this.nonArabicPatterns = this.config.non_arabic_patterns.map(pattern => new RegExp(pattern, 'i'));
    this.titlesPattern = new RegExp(`^(${this.config.titles_to_remove.join('|')})\\s+`, 'i');
  }

  isArabicName(name) {
    if (!name || typeof name !== 'string') return false;
    
    const cleanName = name.trim();
    
    const isArabic = this.arabicPatterns.some(pattern => pattern.test(cleanName));
    const hasNonArabic = this.nonArabicPatterns.some(pattern => pattern.test(cleanName));
    
    return isArabic && !hasNonArabic;
  }

  extractFirstName(fullName) {
    if (!fullName || typeof fullName !== 'string') return '';
    
    const cleanName = fullName.trim();
    
    // Remove titles
    const nameWithoutPrefix = cleanName.replace(this.titlesPattern, '');
    
    // Split by spaces and get the first meaningful part
    const parts = nameWithoutPrefix.split(/\s+/);
    
    return parts[0] || '';
  }

  processName(fullName, customOptions = {}) {
    const options = { ...this.config.processing_options, ...customOptions };

    if (!fullName || typeof fullName !== 'string') return '';

    let processedName = fullName.trim();

    // Remove titles if requested
    if (options.removeTitles) {
      processedName = processedName.replace(this.titlesPattern, '');
    }

    // Check Arabic-only condition
    if (options.arabicOnly && !this.isArabicName(processedName)) {
      return '';
    }

    // Extract first name if requested
    if (options.extractFirst) {
      processedName = this.extractFirstName(processedName);
    }

    // Apply length limit if specified
    if (options.maxLength && processedName.length > options.maxLength) {
      processedName = processedName.substring(0, options.maxLength);
    }

    // Capitalize if requested
    if (options.capitalize && processedName) {
      processedName = processedName.replace(/\s+/g, ' ').trim();
    }

    return processedName;
  }

  processContactsFile(inputFile = null, outputFile = null, options = {}) {
    try {
      inputFile = inputFile || this.config.file_settings.input_file;
      outputFile = outputFile || this.config.file_settings.output_file;
      
      console.log(`📖 Reading contacts from: ${inputFile}`);
      
      if (!fs.existsSync(inputFile)) {
        throw new Error(`Input file not found: ${inputFile}`);
      }

      const wb = XLSX.readFile(inputFile);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws);

      console.log(`🔄 Processing ${rows.length} contacts...`);

      let processedCount = 0;
      let skippedCount = 0;
      let errorCount = 0;

      const processedRows = rows.map((row, index) => {
        try {
          const originalName = row.name || '';
          const existingCustomName = row.custom_name || '';

          // Skip if custom_name already exists (unless forced)
          if (existingCustomName.trim() && !options.forceOverwrite) {
            console.log(`${index + 1}: ⏭️  SKIPPED - Custom name exists: "${existingCustomName}"`);
            skippedCount++;
            return row;
          }

          // Process the name
          const processedName = this.processName(originalName, options);

          if (processedName) {
            row.custom_name = processedName;
            console.log(`${index + 1}: ✅ "${originalName}" → "${processedName}"`);
            processedCount++;
          } else {
            console.log(`${index + 1}: ❌ REJECTED - "${originalName}" (doesn't meet conditions)`);
            skippedCount++;
          }

        } catch (error) {
          console.error(`${index + 1}: 🚨 ERROR - ${error.message}`);
          errorCount++;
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

      console.log(`\n🎉 Processing complete!`);
      console.log(`📊 Results:`);
      console.log(`   - Total contacts: ${rows.length}`);
      console.log(`   - ✅ Processed: ${processedCount}`);
      console.log(`   - ⏭️  Skipped: ${skippedCount}`);
      console.log(`   - 🚨 Errors: ${errorCount}`);
      console.log(`📁 Saved to: ${outputFile}`);

      return { processed: processedCount, skipped: skippedCount, errors: errorCount, total: rows.length };

    } catch (error) {
      console.error('❌ Error processing contacts:', error.message);
      throw error;
    }
  }

  // Advanced processing with multiple conditions
  processWithConditions(conditions = {}) {
    const {
      minLength = null,
      maxLength = null,
      mustContain = null,
      mustNotContain = null,
      startsWith = null,
      endsWith = null,
      customFilter = null
    } = conditions;

    return (fullName) => {
      let processedName = this.processName(fullName);

      if (!processedName) return '';

      // Length conditions
      if (minLength && processedName.length < minLength) return '';
      if (maxLength && processedName.length > maxLength) return '';

      // Content conditions
      if (mustContain && !processedName.includes(mustContain)) return '';
      if (mustNotContain && processedName.includes(mustNotContain)) return '';

      // Start/end conditions
      if (startsWith && !processedName.startsWith(startsWith)) return '';
      if (endsWith && !processedName.endsWith(endsWith)) return '';

      // Custom filter function
      if (customFilter && typeof customFilter === 'function') {
        if (!customFilter(processedName, fullName)) return '';
      }

      return processedName;
    };
  }

  // Batch processing with different rules
  batchProcess(batchRules = []) {
    const results = [];

    batchRules.forEach((rule, index) => {
      console.log(`\n🔄 Processing batch ${index + 1}: ${rule.name || 'Unnamed rule'}`);
      
      const result = this.processContactsFile(
        rule.inputFile,
        rule.outputFile,
        rule.options
      );
      
      results.push({
        batch: index + 1,
        name: rule.name,
        ...result
      });
    });

    return results;
  }

  demo() {
    console.log('🧪 Advanced Name Processing Demo\n');
    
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

    console.log('1. Default processing (first name, Arabic only):');
    testNames.forEach(name => {
      const result = this.processName(name);
      console.log(`   "${name}" → "${result}"`);
    });

    console.log('\n2. All names (no Arabic filter):');
    testNames.forEach(name => {
      const result = this.processName(name, { arabicOnly: false });
      console.log(`   "${name}" → "${result}"`);
    });

    console.log('\n3. Max 6 characters, Arabic only:');
    testNames.forEach(name => {
      const result = this.processName(name, { maxLength: 6 });
      console.log(`   "${name}" → "${result}"`);
    });

    console.log('\n4. Custom condition - names containing "محمد":');
    const customProcessor = this.processWithConditions({ mustContain: 'محمد' });
    testNames.forEach(name => {
      const result = customProcessor(name);
      console.log(`   "${name}" → "${result}"`);
    });
  }

  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    this.setupPatterns();
    console.log('✅ Configuration updated');
  }

  saveConfig(configFile = 'name-config.json') {
    try {
      fs.writeFileSync(configFile, JSON.stringify(this.config, null, 2));
      console.log(`✅ Configuration saved to ${configFile}`);
    } catch (error) {
      console.error(`❌ Error saving config: ${error.message}`);
    }
  }
}

// CLI usage
if (require.main === module) {
  const processor = new AdvancedNameProcessor();
  
  const args = process.argv.slice(2);
  
  if (args.includes('--demo')) {
    processor.demo();
    process.exit(0);
  }

  if (args.includes('--config')) {
    console.log('📋 Current configuration:');
    console.log(JSON.stringify(processor.config, null, 2));
    process.exit(0);
  }

  // Default processing
  processor.processContactsFile();
}

module.exports = AdvancedNameProcessor;
