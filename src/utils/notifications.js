import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

const toastTitles = {
    success: 'Success',
    error: 'Something went wrong',
    warning: 'Please check',
    info: 'Notice',
};

export const showToast = (type, message) => Swal.fire({
    toast: true,
    position: 'top-end',
    icon: type,
    title: toastTitles[type],
    text: message,
    showConfirmButton: false,
    showCloseButton: true,
    timer: 3500,
    timerProgressBar: true,
    width: 'min(420px, calc(100vw - 2rem))',
    customClass: { popup: 'app-toast' },
    didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer);
        toast.addEventListener('mouseleave', Swal.resumeTimer);
    },
});

export const confirmAction = async ({ title, text, confirmButtonText = 'Confirm' }) => {
    const result = await Swal.fire({
        title,
        text,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText,
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#64748b',
        reverseButtons: true,
        focusCancel: true,
    });

    return result.isConfirmed;
};
