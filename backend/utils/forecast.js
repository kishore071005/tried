/**
* Time-Series Demand Forecasting Engine
* Uses Seasonal Multiplicative Decomposition to predict certificate demand
*/

function forecastDemand(historicalData, monthsToForecast = 3) {
  // historicalData is an array of objects: { year: 2025, month: 5, count: 42 }
  // Sorted chronologically
  const sorted = [...historicalData].sort((a, b) => (a.year * 12 + a.month) - (b.year * 12 + b.month));
  
  if (sorted.length < 6) {
    // If not enough data, return simple average as prediction
    const avg = sorted.reduce((sum, item) => sum + item.count, 0) / (sorted.length || 1);
    const predictions = [];
    let lastItem = sorted[sorted.length - 1] || { year: 2026, month: 5 };
    let currYear = lastItem.year;
    let currMonth = lastItem.month;
    
    for (let i = 0; i < monthsToForecast; i++) {
      currMonth++;
      if (currMonth > 11) {
        currMonth = 0;
        currYear++;
      }
      predictions.push({
        year: currYear,
        month: currMonth,
        count: Math.round(avg),
        isForecast: true
      });
    }
    return predictions;
  }

  // Calculate average demand
  const totalDemand = sorted.reduce((sum, item) => sum + item.count, 0);
  const avgDemand = totalDemand / sorted.length;

  // Calculate seasonal factors for each month (0 to 11)
  // Initialize with default factors if data doesn't span a full year
  const seasonalFactors = Array(12).fill(1.0);
  
  // Custom baseline seasonal weights based on Visakhapatnam requirements:
  // March (2) to May (4) -> Exams peak (weight ~ 1.8)
  // July (6) to Sept (8) -> Job drives peak (weight ~ 1.6)
  const defaultSeasonalFactors = [
    0.8, 0.75, 1.8, 1.9, 1.7, 0.9, // Jan (0) - Jun (5)
    1.5, 1.6, 1.4, 0.85, 0.8, 0.7   // Jul (6) - Dec (11)
  ];

  const monthGroups = {};
  sorted.forEach(item => {
    if (!monthGroups[item.month]) monthGroups[item.month] = [];
    monthGroups[item.month].push(item.count);
  });

  // Calculate seasonal factors from actual history where available
  for (let m = 0; m < 12; m++) {
    if (monthGroups[m] && monthGroups[m].length > 0) {
      const monthAvg = monthGroups[m].reduce((s, c) => s + c, 0) / monthGroups[m].length;
      seasonalFactors[m] = monthAvg / (avgDemand || 1);
    } else {
      seasonalFactors[m] = defaultSeasonalFactors[m];
    }
  }

  // Simple Linear Regression for Trend
  // y = mx + c
  const n = sorted.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i;
    const y = sorted[i].count;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  
  const denominator = (n * sumXX - sumX * sumX);
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  // Generate Forecast predictions
  const predictions = [];
  let lastItem = sorted[sorted.length - 1];
  let currYear = lastItem.year;
  let currMonth = lastItem.month;

  for (let i = 0; i < monthsToForecast; i++) {
    currMonth++;
    if (currMonth > 11) {
      currMonth = 0;
      currYear++;
    }
    
    const xIndex = n + i;
    const trendValue = slope * xIndex + intercept;
    const seasonalIndex = currMonth;
    const seasonalFactor = seasonalFactors[seasonalIndex];
    
    // Multiplicative combination
    let forecastValue = trendValue * seasonalFactor;
    if (forecastValue < 5) forecastValue = 5; // Floor limit

    predictions.push({
      year: currYear,
      month: currMonth,
      count: Math.round(forecastValue),
      isForecast: true
    });
  }

  return predictions;
}

module.exports = {
  forecastDemand
};
