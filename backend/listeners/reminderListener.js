const appointmentEvents = require('../events/appointmentEvents');

appointmentEvents.on('error', (err) => {
  console.error(`[REMINDER] emitter error | ${err.message}`);
});

appointmentEvents.on('appointment-booked', async (payload) => {
  const { appointmentNo, doctorName, date, timeSlot } = payload || {};
  try {
    const formattedDate =
      date instanceof Date ? date.toISOString().slice(0, 10) : String(date || '').slice(0, 10);

    console.log(
      `[REMINDER] start | appointmentNo=${appointmentNo} | doctor="${doctorName}" | date=${formattedDate} | slot=${timeSlot} | time=${new Date().toISOString()}`
    );

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log(
      `[REMINDER] done  | appointmentNo=${appointmentNo} | doctor="${doctorName}" | date=${formattedDate} | slot=${timeSlot} | time=${new Date().toISOString()}`
    );
  } catch (err) {
    console.error(
      `[REMINDER] error | appointmentNo=${appointmentNo || 'unknown'} | ${err.message}`
    );
  }
});
